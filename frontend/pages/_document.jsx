import { Html, Head, Main, NextScript } from 'next/document';

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
        
        {/* ✅ Favicon - ضع الملفات في مجلد public */}
        <link rel="icon" href="/condor_icon.png" sizes="any" />
        <link rel="icon" type="image/png" sizes="32x32" href="/condor_icon.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/condor_icon.png" />
        
        {/* يمكنك أيضاً إضافة Apple Touch Icon */}
        <link rel="apple-touch-icon" href="/condor__logo.png" />
        
        {/* Polyfill for crypto.randomUUID */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                var randomUUID = function() {
                  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
                    var r = Math.random() * 16 | 0;
                    var v = c === 'x' ? r : (r & 0x3) | 0x8;
                    return v.toString(16);
                  });
                };
                if (typeof window !== 'undefined') {
                  window.crypto = window.crypto || {};
                  window.crypto.randomUUID = window.crypto.randomUUID || randomUUID;
                }
                if (typeof globalThis !== 'undefined') {
                  globalThis.crypto = globalThis.crypto || {};
                  globalThis.crypto.randomUUID = globalThis.crypto.randomUUID || randomUUID;
                }
                if (typeof crypto !== 'undefined') {
                  crypto.randomUUID = crypto.randomUUID || randomUUID;
                }
              })();
            `,
          }}
        />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}