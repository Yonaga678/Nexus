import { CAPTURE, captureAudio, captureFormat, checkCapture, checkInput, release as stopStream } from './capture-device.js';
import { t } from './i18n.js';
import { MEDIA_CONFIG, normalizeMediaPreferences, microphoneConstraints, videoConstraints, videoEncoding, screenCaptureConstraints } from './media-devices.js';

// Easy-to-tune recovery limits. Per-device capture and quality live in media-devices.js.
export const RTC_CONFIG = Object.freeze({
  ackTimeoutMs: 10000, connectionTimeoutMs: 25000, restartDelayMs: 4000, maxRestarts: 2,
  maxPendingSignals: 80,
  orientationDelayMs:150,
});

export class NexusCall {
  constructor({ getSocket, getConfig, onChange, onIncoming, onError, mediaDevices = globalThis.navigator?.mediaDevices,
    peerFactory = config => new RTCPeerConnection(config), streamFactory = () => new MediaStream(), getMediaAllowed = () => true, getCanSpeak = () => true, getPeerAllowed = () => true, onAudioState = () => {}, getMediaSettings = () => ({}), onParticipants = () => {} }) {
    Object.assign(this, { getSocket, getConfig, onChange, onIncoming, onError, mediaDevices, peerFactory, streamFactory, getMediaAllowed, getCanSpeak, getPeerAllowed, onAudioState, getMediaSettings, onParticipants });
    this.active = null; this.peers = new Map(); this.pendingSignals = []; this.generation = 0;
    this.localStream = null; this.cameraStream = null; this.screenStream = null;
    this.preferredMuted = false; this.muted = false; this.deafened = false; this.video = false; this.sharing = false; this.joining = false;
    this.connectionIssue = ''; this.cameraPending = false; this.screenPending = false; this.devicePending = false; this.resumeAfterReconnect = null; this.stageListener = false;
    this.capture=null;
    this.captureDevicesChanged=()=>{
      clearTimeout(this.captureTimer);
      this.captureTimer=setTimeout(()=>this.inspectCaptureDevices().catch(error=>this.onError(error.message)),CAPTURE.deviceSettleMs);
    };
    this.orientationPending=false;this.orientationTimer=null;this.orientationTask=null;
    this.orientationChanged=()=>{this.orientationPending=true;clearTimeout(this.orientationTimer);this.orientationTimer=setTimeout(()=>this.refreshCameraOrientation(),RTC_CONFIG.orientationDelayMs);};
    globalThis.window?.screen?.orientation?.addEventListener?.('change',this.orientationChanged);
    globalThis.window?.addEventListener?.('orientationchange',this.orientationChanged);
  }
  bind(socket) {
    socket.on('rtc:signal', signal => this.signal(signal).catch(error => this.onError(error.message)));
    socket.on('voice:peer-blocked', ({socketIds}) => {
      for (const socketId of socketIds) { this.disposePeer(this.peers.get(socketId)); this.peers.delete(socketId); }
      this.pendingSignals=this.pendingSignals.filter(signal=>!socketIds.includes(signal.from));
      if (![...this.peers.values()].some(peer=>peer.reportedIssue)) this.connectionIssue='';
      this.onChange();
    });
    socket.on('voice:peer-available', ({conversationId,peer}) => {
      if(this.active?.conversationId===conversationId && this.getPeerAllowed(peer.userId)) this.createPeer(peer.socketId,true).catch(error=>this.onError(error.message));
    });
    socket.on('voice:left', ({ socketId }) => {
      const peer = this.peers.get(socketId); this.disposePeer(peer); this.peers.delete(socketId);
      if (![...this.peers.values()].some(item => item.reportedIssue)) this.connectionIssue = '';
      this.onChange();
    });
    socket.on('voice:removed', ({ conversationId, reason }) => {
      if (this.active?.conversationId === conversationId) { this.leave(false); this.onError(reason || 'Your channel access changed.'); }
    });
    socket.on('call:incoming', this.onIncoming);
    socket.on('call:declined', ({ conversationId }) => {
      if (this.active?.conversationId === conversationId) { this.leave(); this.onError('The call was declined.'); }
    });
    socket.on('disconnect', () => {
      if (this.active || this.joining) {
        const resume = this.active ? { conversationId: this.active.conversationId, video: this.video } : null;
        this.leave(false); this.resumeAfterReconnect = resume;
        this.onError('Connection interrupted. Your call will reconnect when the network returns.');
      }
    });
  }
  async emit(event, payload = {}) {
    const socket = this.getSocket();
    if (!socket?.connected) throw new Error(t('Connect to Nexus before joining a call.'));
    return new Promise((resolve, reject) => socket.timeout(RTC_CONFIG.ackTimeoutMs).emit(event, payload, (error, response) => {
      if (error) reject(new Error('The server did not respond. Please try again.'));
      else if (!response?.ok) { const failure=new Error(response?.error || 'The call could not connect.');failure.moderation=response?.moderation;reject(failure); }
      else resolve(response);
    }));
  }
  async join(conversationId, { video = false, invite = false } = {}) {
    if (this.joining || this.active?.conversationId === conversationId) return;
    if (video && !this.getMediaAllowed(conversationId)) throw new Error(t('Camera and screen sharing are disabled in this channel.'));
    const canSpeak = this.getCanSpeak(conversationId);
    if ((canSpeak || video) && !this.mediaDevices?.getUserMedia) throw new Error(t('Calls need HTTPS or localhost, microphone access and a supported browser.'));
    if (this.active) this.leave();
    const generation = ++this.generation;
    this.joining = true; this.onChange();
    try {
      const stream = canSpeak || video ? await this.mediaDevices.getUserMedia({ audio: canSpeak ? microphoneConstraints(this.getMediaSettings()) : false, video: video ? this.cameraConstraints() : false }) : this.streamFactory();
      if (generation !== this.generation) { stopStream(stream); return; }
      this.localStream = stream; this.video = video; this.stageListener = !canSpeak; this.connectionIssue = '';
      this.watchInputTracks();
      this.applyAudioState(); // Disable captured audio before any peer can receive it.
      const result = await this.emit('voice:join', { conversationId, muted: this.muted, deafened: this.deafened });
      if (generation !== this.generation) return;
      this.stageListener = !canSpeak || result.canSpeak === false || Boolean(result.stageListener);
      this.applyAudioState();
      this.active = { conversationId, startedAt: Date.now() };
      if(Array.isArray(result.participants))this.onParticipants({conversationId,participants:result.participants});
      this.onChange();
      const pending = this.pendingSignals.splice(0);
      for (const signal of pending) await this.signal(signal);
      for (const peer of result.peers) await this.createPeer(peer.socketId, true);
      await this.update();
      if (invite) await this.emit('call:invite', { conversationId, video });
    } catch (error) {
      if (generation !== this.generation) return;
      this.leave();
      if (error.name === 'NotAllowedError') throw new Error(t('Microphone or camera access was denied. Allow it in your browser and try again.'));
      if (error.name === 'NotFoundError') throw new Error(t('No microphone or camera was found. Connect a device and try again.'));
      if (error.name === 'NotReadableError') throw new Error(t('Another app is using this device. Close it and try again.'));
      throw error;
    } finally { if (generation === this.generation) { this.joining = false; this.onChange();if(this.orientationPending)this.orientationChanged(); } }
  }
  cameraConstraints() { return videoConstraints('camera', this.getMediaSettings()); }
  async refreshCameraOrientation() {
    const track=this.currentCameraTrack();if(!this.active||!track){this.orientationPending=false;return;}
    if(this.joining||this.cameraPending||this.devicePending){this.orientationPending=true;return;}
    if(this.orientationTask)return this.orientationTask;
    const generation=this.generation;this.orientationPending=false;
    const task=(async()=>{try{await track.applyConstraints(this.cameraConstraints());if(generation===this.generation&&this.currentCameraTrack()===track)this.onChange();}
      catch(error){if(generation===this.generation)console.warn('[Nexus camera] Orientation refresh kept the existing camera.',{name:error.name});}
    })();this.orientationTask=task;try{await task;}finally{if(this.orientationTask===task)this.orientationTask=null;if(this.orientationPending)this.orientationChanged();}
  }
  watchInputTracks() {
    for (const track of [...(this.localStream?.getAudioTracks() || []), ...(this.currentCameraTrack() ? [this.currentCameraTrack()] : [])]) {
      track.onended = () => {
        if(!this.active)return;
        if(track.kind==='video' && !this.currentCameraTrack()) {
          this.video=false;
          this.replaceSources([['cameraTransceiver',null]]).catch(error=>this.onError(error.message));
          this.update().catch(error=>this.onError(error.message));
        }
        this.onError(t('{0} disconnected. Choose a connected device from the call controls.',[track.kind==='audio'?t('Microphone'):t('Camera')]));
        this.onChange();
      };
    }
  }
  currentCameraTrack() { return this.cameraStream?.getVideoTracks().find(track => track.readyState === 'live') || this.localStream?.getVideoTracks().find(track => track.readyState === 'live') || null; }
  currentScreenTrack() { return this.screenStream?.getVideoTracks().find(track => track.readyState === 'live') || null; }
  currentScreenAudioTrack() { return this.screenStream?.getAudioTracks().find(track => track.readyState === 'live') || null; }
  currentVideoTrack() { return this.currentScreenTrack() || this.currentCameraTrack(); }
  enqueue(peer, action) { const task = peer.operations.catch(() => {}).then(action); peer.operations = task; return task; }
  async createPeer(socketId, offer = false) {
    if (this.peers.has(socketId)) {
      const peer=this.peers.get(socketId);
      if(offer&&!peer.pc.remoteDescription&&!peer.pc.localDescription)await this.enqueue(peer,()=>this.makeOffer(peer));
      return peer;
    }
    const config = this.getConfig();
    const pc = this.peerFactory({ iceServers: config.iceServers || [], iceTransportPolicy: config.iceTransportPolicy || 'all', bundlePolicy: 'max-bundle' });
    const peer = { pc, socketId, stream: this.streamFactory(), cameraStream: this.streamFactory(), screenStream: this.streamFactory(), screenAudioStream: this.streamFactory(),
      candidates: [], operations: Promise.resolve(), makingOffer: false, ignoreOffer: false,
      polite: String(this.getSocket()?.id).localeCompare(socketId) > 0,
      reportedIssue: false, localCandidates: 0, restarts: 0, timer: null, restartTimer: null, remoteMids: null, negotiated: false };
    this.peers.set(socketId, peer);
    // Only the offerer creates slots. An answerer binds the remote offered slots;
    // stopping speculative addTransceiver slots can cause endless renegotiation.
    peer.ready = Promise.resolve();
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) { peer.localCandidates++; this.emit('rtc:signal', { to: socketId, type: 'candidate', data: candidate.toJSON() }).catch(() => {}); }
    };
    pc.ontrack = ({ track, transceiver }) => {
      const expected=track.kind==='audio'?[peer.remoteMids?.audio,peer.remoteMids?.screenAudio]:[peer.remoteMids?.camera,peer.remoteMids?.screen];
      if(expected.some(mid=>mid!=null)&&!expected.includes(transceiver?.mid))return;
      const screen = peer.remoteMids?.screen != null ? transceiver?.mid === peer.remoteMids.screen : transceiver === peer.screenTransceiver || transceiver?.mid != null && transceiver.mid === peer.screenTransceiver?.mid || transceiver === pc.getTransceivers().filter(item => item.mid != null && item.receiver?.track?.kind === 'video')[1];
      const screenAudio = track.kind === 'audio' && (peer.remoteMids?.screenAudio != null ? transceiver?.mid === peer.remoteMids.screenAudio : transceiver === peer.screenAudioTransceiver || transceiver?.mid != null && transceiver.mid === peer.screenAudioTransceiver?.mid || transceiver === pc.getTransceivers().filter(item => item.mid != null && item.receiver?.track?.kind === 'audio')[1]);
      const stream = track.kind === 'audio' ? screenAudio ? peer.screenAudioStream : peer.stream : screen ? peer.screenStream : peer.cameraStream;
      for(const previous of stream.getTracks())if(previous!==track)stream.removeTrack(previous);
      if (!stream.getTracks().some(item => item.id === track.id)) stream.addTrack(track);
      track.onunmute = () => this.onChange(); track.onmute = () => this.onChange(); track.onended = () => this.onChange(); this.onChange();
    };
    pc.onnegotiationneeded = () => {
      if (peer.negotiated && pc.signalingState === 'stable' && !peer.makingOffer) this.enqueue(peer, () => this.makeOffer(peer)).catch(error => this.report(peer,error.message));
    };
    pc.onicecandidateerror = event => console.warn('[Nexus media] ICE gathering issue', { code: event.errorCode, candidates: peer.localCandidates });
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        clearTimeout(peer.timer); clearTimeout(peer.restartTimer); peer.restartTimer=null; peer.restarts=0; peer.reportedIssue = false;
        if (![...this.peers.values()].some(item => item.reportedIssue)) this.connectionIssue = '';
      } else if (['failed', 'disconnected'].includes(pc.connectionState) && !peer.restartTimer) {
        peer.restartTimer = setTimeout(() => {
          peer.restartTimer = null;
          if (!['connected', 'closed'].includes(pc.connectionState)) this.restartPeer(peer).catch(error => this.report(peer, error.message));
        }, config.rtcRestartDelayMs || RTC_CONFIG.restartDelayMs);
      }
      this.onChange();
    };
    peer.timer = setTimeout(() => {
      if (pc.connectionState !== 'connected') this.report(peer, config.hasTurn
        ? t('The media connection could not be established. Rejoin and check the relay connection.')
        : t('No direct media connection was found. This deployment needs a working TURN relay for this network.'));
    }, config.rtcConnectionTimeoutMs || RTC_CONFIG.connectionTimeoutMs);
    await peer.ready;
    if (offer) await this.enqueue(peer, () => this.makeOffer(peer));
    return peer;
  }
  report(peer, message) {
    if (peer.reportedIssue || !this.active || peer.pc.connectionState === 'closed') return;
    console.error('[Nexus media]', { connection: peer.pc.connectionState, signaling: peer.pc.signalingState, candidates: peer.localCandidates, restarts: peer.restarts, message });
    peer.reportedIssue = true; this.connectionIssue = message; this.onError(message); this.onChange();
  }
  async configureSenders(peer, preferences = this.getMediaSettings()) {
    for (const [sender, encoding] of [[peer.audioTransceiver?.sender, { maxBitrate: MEDIA_CONFIG.audioBitrate }], [peer.cameraTransceiver?.sender, videoEncoding('camera', preferences)], [peer.screenTransceiver?.sender, videoEncoding('screen', this.capture ? {...preferences,screenResolution:this.capture.screenResolution,screenFps:this.capture.screenFps} : preferences)], [peer.screenAudioTransceiver?.sender, { maxBitrate: MEDIA_CONFIG.screenAudioBitrate }]]) {
      if (!sender?.getParameters || !sender.setParameters) continue;
      try { const parameters = sender.getParameters(); if (parameters.encodings?.some(item=>Object.keys(encoding).some(key=>item[key]!==encoding[key]))) { for (const item of parameters.encodings) Object.assign(item, encoding); await sender.setParameters(parameters); } }
      catch (error) { console.warn('[Nexus media] Browser could not apply an encoding preference.', { name: error.name }); }
    }
  }
  async makeOffer(peer, restart = false) {
    if (!this.active || this.peers.get(peer.socketId)!==peer || peer.pc.connectionState === 'closed' || peer.pc.signalingState!=='stable') return;
    try {
      peer.makingOffer = true;
      if(!peer.audioTransceiver){
        peer.audioTransceiver=peer.pc.addTransceiver('audio',{direction:'sendrecv'});
        peer.cameraTransceiver=peer.pc.addTransceiver('video',{direction:'sendrecv'});
        peer.screenTransceiver=peer.pc.addTransceiver('video',{direction:'sendrecv'});
        // Append the optional presentation audio slot; legacy camera/screen MIDs stay stable.
        peer.screenAudioTransceiver=peer.pc.addTransceiver('audio',{direction:'sendrecv'});
        peer.videoSender=peer.cameraTransceiver.sender;
        peer.ready=this.bindLocalTracks(peer);await peer.ready;
      }
      await peer.pc.setLocalDescription(await peer.pc.createOffer(restart ? { iceRestart: true } : {}));
      await this.emit('rtc:signal', { to: peer.socketId, type: 'offer', data: peer.pc.localDescription.toJSON(), media: this.mediaMids(peer) });
    } finally { peer.makingOffer = false; }
  }
  async bindLocalTracks(peer) {
    for(const [transceiver,track,stream] of [[peer.audioTransceiver,this.localStream?.getAudioTracks()[0]||null,this.localStream],[peer.cameraTransceiver,this.currentCameraTrack(),this.cameraStream||this.localStream],[peer.screenTransceiver,this.currentScreenTrack(),this.screenStream],[peer.screenAudioTransceiver,this.currentScreenAudioTrack(),this.screenStream]]){
      if (!transceiver) continue; // Older peers offer only the original three slots.
      transceiver.direction='sendrecv';
      if(stream)transceiver.sender.setStreams?.(stream);
      await transceiver.sender.replaceTrack(track);
    }
    await this.configureSenders(peer);
  }
  async signal(signal) {
    if(signal.userId && !this.getPeerAllowed(signal.userId))return;
    if (!this.active) {
      if (this.joining && this.pendingSignals.length < RTC_CONFIG.maxPendingSignals) this.pendingSignals.push(signal);
      return;
    }
    if (signal.conversationId && signal.conversationId !== this.active.conversationId) return;
    const { from, type, data } = signal;
    const peer = await this.createPeer(from); await peer.ready;
    return this.enqueue(peer, async () => {
      const pc = peer.pc;
      if (pc.connectionState === 'closed') return;
      if (type === 'candidate') {
        if (peer.ignoreOffer) return;
        if (pc.remoteDescription) await pc.addIceCandidate(data);
        else if(peer.candidates.length<RTC_CONFIG.maxPendingSignals)peer.candidates.push(data);
        return;
      }
      const collision = type === 'offer' && (peer.makingOffer || pc.signalingState !== 'stable');
      peer.ignoreOffer = !peer.polite && collision;
      if (peer.ignoreOffer) return;
      if (collision && pc.signalingState === 'have-local-offer') await pc.setLocalDescription({ type: 'rollback' });
      if (signal.media) peer.remoteMids = signal.media;
      await pc.setRemoteDescription(data);
      if (type === 'offer') await this.adoptOfferedSlots(peer);
      for (const candidate of peer.candidates.splice(0)) await pc.addIceCandidate(candidate);
      if (type === 'offer') {
        await pc.setLocalDescription(await pc.createAnswer());
        await this.emit('rtc:signal', { to: from, type: 'answer', data: pc.localDescription.toJSON(), media: this.mediaMids(peer) });
      }
      peer.negotiated = true; await this.configureSenders(peer);
    });
  }
  async adoptOfferedSlots(peer) {
    // addTransceiver-created slots on an answerer are not reused by a remote offer.
    // Bind senders to the actual offered m-lines before creating the answer.
    const offered = peer.pc.getTransceivers().filter(item => item.mid != null && !item.stopped);
    const kind = item => item.receiver?.track?.kind || item.sender.track?.kind;
    const video = offered.filter(item => kind(item) === 'video');
    const resolve = (name, fallback) => offered.find(item => item.mid === peer.remoteMids?.[name]) || fallback;
    const audioSlots = offered.filter(item => kind(item) === 'audio');
    const audio = resolve('audio', audioSlots[0]);
    const screenAudio = resolve('screenAudio', audioSlots.find(item => item !== audio));
    const camera = resolve('camera', video[0]), screen = resolve('screen', video[1]);
    if (!audio || !camera || !screen || camera === screen) throw new Error(t('The remote call did not offer separate audio, camera and screen slots. Rejoin with an updated client.'));
    const selected = new Set([audio, camera, screen, screenAudio]);
    for (const transceiver of peer.pc.getTransceivers()) {
      if (selected.has(transceiver) || transceiver.stopped) continue;
      await transceiver.sender.replaceTrack(null);
      // A rolled-back local offer can leave unassociated transceivers. Keep
      // them inactive: stopping a slot with no MID cannot be acknowledged.
      transceiver.direction='inactive';
    }
    peer.audioTransceiver = audio; peer.cameraTransceiver = camera; peer.screenTransceiver = screen; peer.screenAudioTransceiver = screenAudio; peer.videoSender = camera.sender;
    await this.bindLocalTracks(peer);
  }
  async restartPeer(peer) {
    if (!this.active || peer.pc.connectionState === 'closed' || peer.pc.connectionState === 'connected') return;
    const max = this.getConfig().rtcMaxRestarts ?? RTC_CONFIG.maxRestarts;
    if (peer.restarts >= max) { this.report(peer, t('The media connection was lost. Rejoin the call and check the TURN relay.')); return; }
    peer.restarts++; await this.enqueue(peer, () => this.makeOffer(peer, true));
  }
  async retryConnections() { await Promise.all([...this.peers.values()].map(peer => this.restartPeer(peer))); }
  async update() {
    if (!this.active) return;
    // A mute click during the share acknowledgement must not revoke the pending share.
    await this.emit('voice:update', { muted:this.muted, deafened:this.deafened, camera:this.video,
      ...(!this.screenPending ? {sharing:this.sharing} : {}) }); this.onChange();
  }
  mediaMids(peer) { return { audio: peer.audioTransceiver.mid, camera: peer.cameraTransceiver.mid, screen: peer.screenTransceiver.mid, ...(peer.screenAudioTransceiver ? { screenAudio: peer.screenAudioTransceiver.mid } : {}) }; }
  async reconnect() { const resume = this.resumeAfterReconnect; this.resumeAfterReconnect = null; if (resume && this.getSocket()?.connected) await this.join(resume.conversationId, { video: resume.video }); }
  applyAudioState() { this.muted = this.preferredMuted || this.deafened || this.stageListener; this.syncAudio(); }
  setAudioState({ muted = false, deafened = false } = {}) {
    this.preferredMuted = Boolean(muted); this.deafened = Boolean(deafened); this.applyAudioState();
    this.onAudioState({ muted: this.preferredMuted, deafened: this.deafened }); this.onChange();
    this.update().catch(error => this.onError(error.message));
  }
  toggleMute() {
    if (this.stageListener) { this.onError(t('You are listening to this stage. Only hosts can speak.')); return; }
    this.setAudioState({ muted: this.deafened ? false : !this.preferredMuted, deafened: false });
  }
  toggleDeafen() { this.setAudioState({ muted: this.preferredMuted, deafened: !this.deafened }); }
  syncAudio() { this.localStream?.getAudioTracks().forEach(track => { track.enabled = !this.muted && !this.deafened; }); }
  async applyMediaPreferences(value, previousValue = this.getMediaSettings()) {
    const next = normalizeMediaPreferences(value), previous = normalizeMediaPreferences(previousValue);
    if (this.joining || this.cameraPending || this.screenPending || this.devicePending) throw new Error(t('Wait for the current capture request to finish.'));
    if (!this.active) return;
    const generation = this.generation, oldMicrophone = this.localStream?.getAudioTracks()[0], oldCamera = this.currentCameraTrack(), screen = this.capture ? null : this.currentScreenTrack();
    const microphoneChanged = oldMicrophone?.readyState === 'ended' || ['microphoneId', 'echoCancellation', 'noiseSuppression', 'autoGainControl'].some(key => next[key] !== previous[key]);
    const cameraChanged = next.cameraId !== previous.cameraId || this.video && !oldCamera;
    const qualityChanged = kind => ['Resolution', 'Fps'].some(key => next[kind + key] !== previous[kind + key]);
    let microphoneStream, cameraStream; const replacements = [], constrained = [];
    this.devicePending = true; this.onChange();
    const stillActive = () => generation === this.generation && Boolean(this.active);
    try {
      if (microphoneChanged && !this.stageListener && this.getCanSpeak(this.active.conversationId)) {
        microphoneStream = await this.mediaDevices.getUserMedia({ audio: microphoneConstraints(next), video: false });
        if (!stillActive()) return;
        const track = microphoneStream.getAudioTracks()[0];
        if (!track) throw new Error(t('The selected microphone did not provide an audio track.'));
        if(this.capture) checkInput(track,null,this.currentScreenAudioTrack());
        track.enabled = !this.muted && !this.deafened;
      }
      if (cameraChanged && this.video && this.getMediaAllowed(this.active.conversationId, 'camera')) {
        cameraStream = await this.mediaDevices.getUserMedia({ video: videoConstraints('camera', next), audio: false });
        if (!stillActive()) return;
        const track = cameraStream.getVideoTracks()[0];
        if (!track) throw new Error(t('The selected camera did not provide a video track.'));
        if(this.capture) checkInput(track,null,this.currentScreenTrack());
      }
      for (const [kind, track] of [['camera', cameraChanged ? null : oldCamera], ['screen', screen]]) {
        if (track && qualityChanged(kind)) {
          const rollback = track.getConstraints?.() || videoConstraints(kind, previous, false);
          constrained.push({ track, rollback });
          await track.applyConstraints(videoConstraints(kind, next, false));
          if (!stillActive()) return;
        }
      }
      for (const peer of this.peers.values()) {
        if (microphoneStream && peer.audioTransceiver) replacements.push({ sender: peer.audioTransceiver.sender, next: microphoneStream.getAudioTracks()[0], previous: oldMicrophone || null });
        if (cameraStream && peer.cameraTransceiver) replacements.push({ sender: peer.cameraTransceiver.sender, next: cameraStream.getVideoTracks()[0], previous: oldCamera });
      }
      // Wait for every sender before releasing the old hardware; partial failures roll back.
      const results = await Promise.allSettled(replacements.map(item => item.sender.replaceTrack(item.next)));
      if (!stillActive()) return;
      const failed = results.find(result => result.status === 'rejected'); if (failed) throw failed.reason;
      if (cameraStream) for (const peer of this.peers.values()) peer.cameraTransceiver?.sender.setStreams?.(cameraStream);
      if (microphoneStream) {
        if (oldMicrophone) { oldMicrophone.onended = null; this.localStream.removeTrack(oldMicrophone); oldMicrophone.stop(); }
        this.localStream.addTrack(microphoneStream.getAudioTracks()[0]); microphoneStream = null;
      }
      if (cameraStream) {
        stopStream(this.cameraStream);
        for (const track of this.localStream.getVideoTracks()) { track.onended = null; this.localStream.removeTrack(track); track.stop(); }
        this.cameraStream = cameraStream; cameraStream = null;
      }
      if (screen) screen.contentHint = next.screenFps > 30 ? 'motion' : 'detail';
      const screenAudio = this.currentScreenAudioTrack();
      if (!this.capture && screenAudio) screenAudio.enabled = next.screenAudio;
      this.watchInputTracks(); this.onChange();
      await Promise.all([...this.peers.values()].map(peer => this.configureSenders(peer, next)));
    } catch (error) {
      if (stillActive()) {
        await Promise.allSettled(replacements.map(item => item.sender.replaceTrack(item.previous)));
        await Promise.allSettled(constrained.map(({ track, rollback }) => track.applyConstraints(rollback)));
      }
      throw error;
    } finally {
      stopStream(microphoneStream); stopStream(cameraStream);
      if (generation === this.generation) { this.devicePending = false; this.onChange();if(this.orientationPending)this.orientationChanged(); }
    }
  }
  // Keep the four negotiated senders stable. Changing a source needs no new offer.
  async replaceSources(entries) {
    const jobs=[];
    for(const peer of this.peers.values()) for(const [key,track] of entries) {
      const sender=peer[key]?.sender;
      if(sender && sender.track!==track) jobs.push(sender.replaceTrack(track).catch(error=>{
        if(this.peers.get(peer.socketId)===peer)throw error;
      }));
    }
    const results=await Promise.allSettled(jobs);
    const failed=results.find(result=>result.status==='rejected');
    if(failed) throw failed.reason;
  }
  async replaceVideo() {
    await this.replaceSources([['cameraTransceiver',this.currentCameraTrack()]]);
    await Promise.all([...this.peers.values()].map(peer=>this.configureSenders(peer)));
    await this.update();
  }
  async toggleVideo() {
    if (!this.active || this.cameraPending || this.devicePending || this.screenPending) return;
    if (!this.getMediaAllowed(this.active.conversationId,'camera')) throw new Error(t('Camera and screen sharing are disabled in this channel.'));
    const generation = this.generation;
    this.cameraPending = true; this.onChange();
    try {
      if (this.video) {
        stopStream(this.cameraStream); this.cameraStream = null;
        this.localStream?.getVideoTracks().forEach(track => track.stop()); this.video = false;
      } else {
        const stream = await this.mediaDevices.getUserMedia({ video: this.cameraConstraints(), audio: false });
        if (generation !== this.generation) { stopStream(stream); return; }
        this.cameraStream = stream;
        if(this.capture) checkInput(stream.getVideoTracks()[0],null,this.currentScreenTrack());
        this.video = true;
        this.watchInputTracks();
      }
      await this.replaceVideo();
    } catch (error) {
      if(generation!==this.generation)return;
      stopStream(this.cameraStream); this.cameraStream = null;
      this.localStream?.getVideoTracks().forEach(track => track.stop()); this.video = false;
      await Promise.all([...this.peers.values()].map(peer => peer.cameraTransceiver?.sender.replaceTrack(null).catch(() => {})));
      throw error;
    } finally { if(generation===this.generation) {this.cameraPending = false; this.onChange();if(this.orientationPending)this.orientationChanged();} }
  }
  async toggleScreen() {
    if (!this.active || this.screenPending || this.devicePending) return;
    if (this.sharing) return this.stopScreen();
    if (!this.mediaDevices?.getDisplayMedia) throw new Error(t('This browser cannot share its screen. You can still watch other people’s shared screens.'));
    // Keep the system picker in the original click activation.
    return this.startPresentation(()=>this.mediaDevices.getDisplayMedia(screenCaptureConstraints(this.getMediaSettings())));
  }
  async startCaptureDevice(stream,selection,generation) {
    // Ownership transfers here, including on refusal or cancellation.
    try {
      if(generation!==this.generation || !this.active || this.sharing || this.screenPending || this.devicePending || this.cameraPending) throw new Error(t('Wait for the current capture request to finish.'));
      checkCapture(stream,selection,this);
      await this.startPresentation(()=>stream,selection);
    } finally { if(stream!==this.screenStream) stopStream(stream); }
  }
  async startPresentation(acquire,selection=null) {
    const generation=this.generation;
    const allowed=()=>this.active && this.getMediaAllowed(this.active.conversationId,'screen');
    if(!allowed()) throw new Error(t('Camera and screen sharing are disabled in this channel.'));
    this.screenPending=true; this.onChange();
    let stream,announced=false;
    try {
      stream=await acquire();
      if(generation!==this.generation) return;
      const video=stream.getVideoTracks()[0];
      if(!video || video.readyState!=='live') throw new Error(t('The selected source did not provide a screen video track.'));
      if(!allowed()) throw new Error(t('Camera and screen sharing are disabled in this channel.'));
      // Do not publish even a frame until the server confirms current channel access.
      announced=true;
      await this.emit('voice:update',{sharing:true});
      if(generation!==this.generation) return;
      if(!allowed() || video.readyState!=='live') throw new Error(t('The selected device is unavailable.'));
      if(selection) checkCapture(stream,selection,this);
      this.capture=selection ? {...selection,...captureFormat(video,selection)} : null;
      this.screenStream=stream; this.sharing=true;
      video.contentHint=(this.capture?.screenFps || normalizeMediaPreferences(this.getMediaSettings()).screenFps)>30 ? 'motion' : 'detail';
      video.onended=()=>{
        if(this.screenStream!==stream)return;
        if(selection)this.onError(t('Capture device disconnected. Sharing stopped.'));
        return this.stopScreen().catch(error=>this.onError(error.message));
      };
      for(const audio of stream.getAudioTracks()) this.watchGameAudio(stream,audio);
      if(selection) this.mediaDevices?.addEventListener?.('devicechange',this.captureDevicesChanged);
      await this.replaceSources([['screenTransceiver',video],['screenAudioTransceiver',this.currentScreenAudioTrack()]]);
      if(this.screenStream===stream) await Promise.all([...this.peers.values()].map(peer=>this.configureSenders(peer)));
    } catch(error) {
      if(generation!==this.generation) return;
      if(stream && stream===this.screenStream) await this.stopScreen().catch(()=>{});
      else if(announced) await this.emit('voice:update',{sharing:false}).catch(()=>{});
      throw error;
    } finally {
      if(stream!==this.screenStream) stopStream(stream);
      if(generation===this.generation) {this.screenPending=false; this.onChange();}
    }
  }
  watchGameAudio(stream,track) {
    track.onended=()=>{
      if(stream!==this.screenStream || !stream.getAudioTracks().includes(track)) return;
      stream.removeTrack(track);
      if(this.capture) { this.capture.audioId=''; this.onError(t('Game audio disconnected. Video is still live.')); }
      this.onChange();
      return this.replaceSources([['screenAudioTransceiver',null]]).catch(error=>this.onError(error.message));
    };
  }
  async setCaptureAudio(id,stillRequested=()=>true) {
    const stream=this.screenStream, capture=this.capture;
    if(!capture || !stream || this.screenPending || this.devicePending) throw new Error(t('Wait for the current capture request to finish.'));
    if(capture.audioId===id && this.currentScreenAudioTrack()) return;
    this.screenPending=true; this.onChange();
    let input;
    try {
      if(id) {
        input=await this.mediaDevices.getUserMedia({video:false,audio:captureAudio(id)});
        if(this.screenStream!==stream || !stillRequested()) return;
        checkInput(input.getAudioTracks()[0],id,this.localStream?.getAudioTracks()[0]);
        if(!this.getMediaAllowed(this.active.conversationId,'screen')) throw new Error(t('Camera and screen sharing are disabled in this channel.'));
        await this.emit('voice:update',{sharing:true});
        if(this.screenStream!==stream || !stillRequested()) return;
        checkInput(input.getAudioTracks()[0],id,this.localStream?.getAudioTracks()[0]);
      }
      const next=input?.getAudioTracks()[0] || null;
      if(!next) {
        for(const track of stream.getAudioTracks()) {track.onended=null;stream.removeTrack(track);track.stop();}
        capture.audioId='';
      }
      try { await this.replaceSources([['screenAudioTransceiver',next]]); }
      catch(error) {
        if(this.screenStream===stream && next) {
          await this.replaceSources([['screenAudioTransceiver',this.currentScreenAudioTrack()]]).catch(()=>{});
          throw error;
        }
      }
      if(this.screenStream!==stream || !next) return;
      for(const track of stream.getAudioTracks()) {track.onended=null;stream.removeTrack(track);track.stop();}
      capture.audioId='';
      if(next.readyState==='live') {
        stream.addTrack(next);this.watchGameAudio(stream,next);capture.audioId=id;input=null;
      } else throw new Error(t('The selected device is unavailable.'));
    } finally {
      stopStream(input);
      if(this.screenStream===stream) {this.screenPending=false;this.onChange();}
    }
  }
  async inspectCaptureDevices() {
    const capture=this.capture,stream=this.screenStream;
    if(!capture || !this.mediaDevices?.enumerateDevices) return;
    const devices=await this.mediaDevices.enumerateDevices();
    if(stream!==this.screenStream || globalThis.document?.hidden) return;
    const missing=(kind,id)=>id && !devices.some(item=>item.kind===kind && item.deviceId===id);
    if(missing('videoinput',capture.videoId)) {this.onError(t('Capture device disconnected. Sharing stopped.'));await this.stopScreen();}
    else if(missing('audioinput',capture.audioId)) {
      const track=this.currentScreenAudioTrack();
      if(track) {track.stop();await track.onended?.();}
    }
  }
  clearCapture() {
    clearTimeout(this.captureTimer);
    this.mediaDevices?.removeEventListener?.('devicechange',this.captureDevicesChanged);
    this.capture=null; stopStream(this.screenStream); this.screenStream=null; this.sharing=false;
  }
  async stopScreen() {
    const generation=this.generation;
    this.clearCapture();
    if(!this.active) return;
    this.screenPending=true;this.onChange();
    try {
      await Promise.all([this.replaceSources([['screenTransceiver',null],['screenAudioTransceiver',null]]),
        this.emit('voice:update',{sharing:false})]);
    } finally {if(generation===this.generation) {this.screenPending=false;this.onChange();}}
  }
  disposePeer(peer) {
    if (!peer) return; clearTimeout(peer.timer); clearTimeout(peer.restartTimer);
    peer.pc.onconnectionstatechange = null; peer.pc.ontrack = null; peer.pc.onicecandidate = null; peer.pc.onnegotiationneeded = null; peer.pc.onicecandidateerror = null; peer.pc.close();
  }
  leave(notify = true) {
    clearTimeout(this.orientationTimer);this.orientationPending=false;this.orientationTask=null;
    ++this.generation;
    if (notify && this.getSocket()?.connected) this.emit('voice:leave').catch(() => {});
    for (const peer of this.peers.values()) this.disposePeer(peer);
    this.peers.clear(); this.pendingSignals = [];
    this.clearCapture();
    for (const stream of [this.localStream, this.cameraStream]) stopStream(stream);
    this.active = null; this.localStream = null; this.cameraStream = null; this.screenStream = null;
    this.resumeAfterReconnect = null; this.stageListener = false;
    this.applyAudioState(); this.video = false; this.sharing = false; this.joining = false; this.connectionIssue = ''; this.cameraPending = false; this.screenPending = false; this.devicePending = false; this.onChange();
  }
}
