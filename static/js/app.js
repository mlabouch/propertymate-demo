/* PropertyMate - boot */
(function () {
  'use strict';
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { window.PM.start(); });
  } else {
    window.PM.start();
  }
})();
