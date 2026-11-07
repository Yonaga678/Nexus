'use strict';

// Bound expensive asynchronous work before allocating its CPU/memory budget.
class WorkQueue {
  constructor({ concurrency = 2, queued = 32, timeoutMs = 10000, message = 'The server is busy. Please try again shortly.' } = {}) {
    if (!Number.isSafeInteger(concurrency) || concurrency < 1 || !Number.isSafeInteger(queued) || queued < 0 || !Number.isSafeInteger(timeoutMs) || timeoutMs < 1) throw new Error('Invalid work queue limits.');
    Object.assign(this,{ concurrency, queued, timeoutMs, message }); this.active = 0; this.waiting = [];
  }
  busy() { const error = new Error(this.message); error.status = 503; error.publicCode = 'SERVER_BUSY'; error.details = { retryAfterMs: 1000 }; return error; }
  run(work) {
    if (this.active >= this.concurrency && this.waiting.length >= this.queued) return Promise.reject(this.busy());
    return new Promise((resolve,reject) => {
      const item = { work, resolve, reject, timer: null };
      if (this.active >= this.concurrency) {
        item.timer = setTimeout(() => { const at = this.waiting.indexOf(item); if (at >= 0) { this.waiting.splice(at,1); reject(this.busy()); } },this.timeoutMs);
        item.timer.unref(); this.waiting.push(item);
      } else this.start(item);
    });
  }
  start(item) {
    clearTimeout(item.timer); this.active++;
    Promise.resolve().then(item.work).then(item.resolve,item.reject).finally(() => { this.active--; if (this.waiting.length) this.start(this.waiting.shift()); });
  }
  snapshot() { return { active: this.active, queued: this.waiting.length, concurrency: this.concurrency }; }
}
module.exports = { WorkQueue };
