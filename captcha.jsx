import React, { useEffect, useRef, useState } from "react";
let loader;
function load() {
  if (!loader)
    loader = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src =
        "https://www.google.com/recaptcha/api.js?render=explicit&hl=pt-BR";
      script.onload = () =>
        window.grecaptcha.ready(() => resolve(window.grecaptcha));
      script.onerror = () => {
        loader = null;
        reject(Error());
      };
      document.head.appendChild(script);
    });
  return loader;
}
export function Captcha({ siteKey }) {
  const box = useRef(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!siteKey) return;
    let mounted = true;
    load()
      .then((api) => {
        if (mounted)
          api.render(box.current, {
            sitekey: siteKey,
            size: box.current.clientWidth < 304 ? "compact" : "normal",
            theme: document.documentElement.dataset.theme || "light",
            "error-callback": () => setError(true),
          });
      })
      .catch(() => setError(true));
    return () => {
      mounted = false;
    };
  }, [siteKey]);
  if (!siteKey) return null;
  return (
    <>
      <div className="captcha" ref={box} />
      {error && (
        <p role="alert">
          Não foi possível carregar o reCAPTCHA. Recarregue a página.
        </p>
      )}
    </>
  );
}
