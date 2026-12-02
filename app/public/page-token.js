// UI-13: a plain (blocking) script in <head>, so it runs before any form field exists to type into.
// It remembers which session the page is opened for; tasks.html compares the live token with it.
window.taskflowPageToken = localStorage.getItem('taskflow.token');
