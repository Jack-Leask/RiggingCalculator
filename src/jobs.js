// Saved jobs: named copies of every input, kept on this device. No DOM access,
// so this file can be unit tested.
var JOBS_KEY = "conductor-rigging-loads-jobs-v1";
var MAX_JOBS = 200;

function cleanName(name){ return String(name == null ? "" : name).replace(/\s+/g, " ").trim().slice(0, 80); }
function sameName(a, b){ return cleanName(a).toLowerCase() === cleanName(b).toLowerCase(); }

// Read the stored list. Anything unreadable is dropped rather than breaking the app.
function parseJobs(text){
  var list;
  try { list = JSON.parse(text); } catch (e) { return []; }
  if (!Array.isArray(list)) return [];
  return list.filter(function(j){
    return j && typeof j === "object" && typeof j.id === "string" && cleanName(j.name) && j.state && typeof j.state === "object";
  });
}

// Save the inputs under a name. A job with the same name (ignoring case) is
// updated in place; a new name goes to the top of the list.
function saveJob(jobs, name, state, now, id){
  var nm = cleanName(name);
  if (!nm) return { jobs: jobs, job: null, replaced: false };
  var copy = JSON.parse(JSON.stringify(state));
  delete copy.jobName;
  var when = (now || new Date()).toISOString();
  for (var i = 0; i < jobs.length; i++) {
    if (sameName(jobs[i].name, nm)) {
      var upd = { id: jobs[i].id, name: nm, savedAt: when, state: copy };
      var next = jobs.slice(); next.splice(i, 1); next.unshift(upd);
      return { jobs: next, job: upd, replaced: true };
    }
  }
  var job = { id: id || ("j" + Date.parse(when).toString(36) + Math.random().toString(36).slice(2, 7)), name: nm, savedAt: when, state: copy };
  return { jobs: [job].concat(jobs).slice(0, MAX_JOBS), job: job, replaced: false };
}

function deleteJob(jobs, id){ return jobs.filter(function(j){ return j.id !== id; }); }
function findJob(jobs, id){ for (var i = 0; i < jobs.length; i++) if (jobs[i].id === id) return jobs[i]; return null; }

// The inputs to use when a job is opened: today's defaults, with the job's
// own values laid over them, so a job saved before a new input existed still opens.
function restoreState(defaults, job){
  var s = {};
  for (var k in defaults) s[k] = (job && job.state && job.state[k] !== undefined) ? job.state[k] : defaults[k];
  s.jobName = job ? job.name : "";
  return s;
}

// A file name that is safe on Windows, Android and iOS.
function fileName(name, date){
  var d = date || new Date();
  var stamp = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  var base = cleanName(name).replace(/[^A-Za-z0-9 _-]+/g, "").trim().replace(/\s+/g, "-").slice(0, 60);
  return "rigging-loads-" + (base ? base + "-" : "") + stamp + ".txt";
}

export { JOBS_KEY, MAX_JOBS, cleanName, parseJobs, saveJob, deleteJob, findJob, restoreState, fileName };
