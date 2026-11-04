'use strict';

// Earlier clients stop polling after this terminal response. Files are always
// served from their original path; this module has no jobs, cache or subprocesses.
function originalPlaybackStatus(file) {
  return {state:'failed',code:'ORIGINAL_ONLY',original:true,url:`/files/${file.id}`,reason:'Nexus serves the original file without conversion.'};
}
module.exports={originalPlaybackStatus};
