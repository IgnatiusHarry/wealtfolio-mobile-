import { useEffect, useRef } from 'react';
import supabase from './supabaseClient';

export default function useRealtime(tables = [], onUpdate) {
  const cbRef = useRef(onUpdate);
  useEffect(() => { cbRef.current = onUpdate; }, [onUpdate]);
  useEffect(() => {
    if (!tables.length) return;
    const channels = tables.map(table =>
      supabase
        .channel('rt-' + table + '-' + Date.now())
        .on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
          cbRef.current && cbRef.current(table, payload);
        })
        .subscribe()
    );
    return () => channels.forEach(ch => supabase.removeChannel(ch));
  }, [tables.join(',')]);
}
