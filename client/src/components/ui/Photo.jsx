import { useState } from 'react';
import { ImageOff } from 'lucide-react';

/** Image with graceful fallback + optional credit line. */
export default function Photo({ src, alt, className = '', credit, license, source }) {
  const [failed, setFailed] = useState(false);
  return (
    <figure className={`relative overflow-hidden bg-navy-800 ${className}`}>
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
          referrerPolicy="no-referrer"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-navy-700 to-navy-900 text-line">
          <ImageOff aria-hidden />
          <span className="sr-only">{alt}</span>
        </div>
      )}
      {credit && (
        <figcaption className="absolute bottom-0 right-0 max-w-full truncate rounded-tl-lg bg-black/60 px-2 py-0.5 text-[10px] text-slate-300">
          {source ? (
            <a href={source} target="_blank" rel="noreferrer" className="hover:text-gold">
              © {credit}
            </a>
          ) : (
            `© ${credit}`
          )}
          {license ? ` · ${license}` : ''}
        </figcaption>
      )}
    </figure>
  );
}
