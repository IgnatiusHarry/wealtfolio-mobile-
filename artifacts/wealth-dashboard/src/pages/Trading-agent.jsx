import React from 'react';
import Head from '@/lib/next-shim/head';

export default function TradingAgentPage() {
  return (
    <div style={{ width: '100vw', height: '100vh', margin: 0, padding: 0, overflow: 'hidden', background: '#000' }}>
      <Head>
        <title>Vibe-Trading Agent | WealthFolio</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=0" />
      </Head>
      <iframe 
        src="https://trading.ignatiusharry.my.id"
        width="100%"
        height="100%"
        style={{ border: 'none' }}
        title="Vibe-Trading"
        allow="clipboard-read; clipboard-write; microphone; camera"
      />
    </div>
  );
}
