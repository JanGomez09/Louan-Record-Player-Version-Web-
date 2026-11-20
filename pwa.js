// ===== Instalación de la web como app (PWA) =====
// - Registra el service worker (sw.js): permite instalar y abrir sin conexión.
// - Muestra el botón "Install App" en Configuración cuando el navegador permite instalar.
// - Pide al navegador que proteja los datos guardados (colección y audios).
//
// Los datos (localStorage e IndexedDB) pertenecen al ORIGEN de la página (dirección + dominio).
// La app instalada se abre en ese mismo origen, así que ve exactamente los mismos datos que la
// página en el navegador. Por eso el manifest usa rutas relativas: nunca se debe mover la
// página a otro dominio o carpeta si se quiere conservar lo guardado.

(function () {

    // En la app de Android (Capacitor) no hace falta: la app ya trae sus propios archivos
    const isNativeApp = !!(window.Capacitor && typeof Capacitor.isNativePlatform === "function" && Capacitor.isNativePlatform());

    const secureContext = location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";

    // ---------- Service worker ----------
    if (!isNativeApp && secureContext && "serviceWorker" in navigator) {
        window.addEventListener("load", function () {
            navigator.serviceWorker.register("sw.js").catch(function (error) {
                console.warn("No se pudo registrar el service worker", error);
            });
        });
    }

    // ---------- ¿Ya está instalada? ----------
    function isInstalled() {
        return window.matchMedia("(display-mode: standalone)").matches ||
               window.matchMedia("(display-mode: window-controls-overlay)").matches ||
               window.navigator.standalone === true;      // iOS
    }

    // ---------- Proteger los datos guardados ----------
    // Con la app instalada se pide almacenamiento "persistente" para que el navegador no borre
    // los datos si hay poco espacio. (Solo se pide instalada: en algunos navegadores muestra un aviso.)
    function protectStorage() {
        if (navigator.storage && navigator.storage.persist) {
            navigator.storage.persisted().then(function (already) {
                if (!already) return navigator.storage.persist();
            }).catch(function () {});
        }
    }

    if (isInstalled()) protectStorage();

    // ---------- Botón "Install App" ----------
    const installBox = document.getElementById("installBox");
    const installBtn = document.getElementById("installApp");
    let installPrompt = null;

    function showInstall(show) {
        if (installBox) installBox.hidden = !show;
    }

    window.addEventListener("beforeinstallprompt", function (event) {
        event.preventDefault();          // se usa el botón de Configuración en vez del aviso automático
        installPrompt = event;
        if (!isInstalled()) showInstall(true);
    });

    if (installBtn) {
        installBtn.addEventListener("click", function () {
            if (!installPrompt) return;

            installPrompt.prompt();

            Promise.resolve(installPrompt.userChoice).then(function (choice) {
                if (choice && choice.outcome === "accepted") showInstall(false);
            }).catch(function () {});

            installPrompt = null;        // el aviso solo se puede usar una vez
            showInstall(false);
        });
    }

    window.addEventListener("appinstalled", function () {
        installPrompt = null;
        showInstall(false);
        protectStorage();
        if (window.Swal) {
            Swal.fire({ toast: true, position: "top", icon: "success", title: "App installed", showConfirmButton: false, timer: 2000 });
        }
    });

})();
