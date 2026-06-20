import React from 'react';
import { useEffect, useState } from 'react';

/**
 * PrivacyText — shows actual content normally, or asterisks when privacy mode is active.
 * 
 * Usage:
 *   <PrivacyText value={amount} label="Rp" /> → shows "Rp 1,000,000" or "Rp *******"
 *   <PrivacyText>{someValue}</PrivacyText>     → shows value or ****
 */
export default function PrivacyText({ value, children, label = '', style = {}, className = '' }) {
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    const update = () => setHidden(document.body.classList.contains('privacy-active'));
    update();
    // Listen for class changes on body
    const observer = new MutationObserver(update);
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const content = value !== undefined ? value : children;

  if (!hidden) {
    return (
      <span className={className} style={style}>
        {label && <>{label} </>}{content}
      </span>
    );
  }

  // Generate asterisks matching the length of the content
  const str = String(content || '');
  const numLen = str.replace(/[^0-9.,]/g, '').length;
  const stars = '●'.repeat(Math.max(6, Math.min(numLen, 12)));

  return (
    <span className={className} style={{ ...style, color: 'var(--text-muted)', letterSpacing: '1px' }}>
      {label && <>{label} </>}{stars}
    </span>
  );
}
