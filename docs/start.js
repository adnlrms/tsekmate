/* An app installed before version 1.4.0 still opens this address, as do old bookmarks such as #scan. Both go straight to the teacher app. */
if (matchMedia('(display-mode: standalone)').matches || navigator.standalone || location.hash.length > 1) location.replace('app/' + location.hash);
