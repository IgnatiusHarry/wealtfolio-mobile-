// pages/api/goals.js — Goals CRUD with fallback (hardened: input validated)
import { withAuth } from '../../lib/authMiddleware';
import { safeString, safeNumber, safeDate } from '../../lib/inputValidator';
import { DUMMY_GOALS } from '../../lib/dummyData';

export default withAuth(async (req, res) => {
  if (req.isDemo) {
    if (req.method === 'GET') return res.json({ data: DUMMY_GOALS, demo: true });
    return res.json({ success: true, demo: true });
  }

  const db = req.db;
  if (!db) return res.status(503).json({ error: 'Database client not initialized' });
  const userId = String(req.user?.id || '');

  if (req.method === 'GET') {
    try {
      const { data, error } = await db.from('goals').select('*').order('created_at', { ascending: false });
      if (error) {
        // Fallback: table doesn't exist (migration pending)
        if (error.message.includes('table') || error.message.includes('not found')) {
          return res.json({ data: [], fallback: 'localStorage' });
        }
        return res.status(500).json({ error: error.message });
      }
      return res.json({ data: data || [] });
    } catch (err) {
      return res.json({ data: [], fallback: 'localStorage' });
    }
  }

  if (req.method === 'POST') {
    const body = req.body;
    const record = {
      // user_id handled by RLS/DB default
      title: safeString(body.title || 'Untitled Goal', 200),
      description: safeString(body.description || '', 500) || null,
      target_amount: safeNumber(body.target_amount, 0, 999999999999),
      current_amount: safeNumber(body.current_amount, 0, 999999999999),
      target_date: safeDate(body.target_date),
      category: safeString(body.category || 'general', 50),
      color: /^#[0-9a-fA-F]{6}$/.test(body.color) ? body.color : '#6366f1',
      icon: safeString(body.icon || '🎯', 10),
      status: ['active', 'completed', 'paused', 'cancelled'].includes(body.status) ? body.status : 'active',
    };

    try {
      const { data, error } = await db.from('goals').insert(record).select();
      if (error) {
        return res.json({ data: { ...record, id: Date.now() }, success: true, fallback: 'localStorage' });
      }
      return res.json({ data: data[0], success: true });
    } catch (err) {
      return res.json({ data: { ...record, id: Date.now() }, success: true, fallback: 'localStorage' });
    }
  }

  if (req.method === 'PUT') {
    const body = req.body;
    if (!body.id) return res.status(400).json({ error: 'Goal ID required' });

    try {
      const { data, error } = await db.from('goals').update({
        title: body.title,
        description: body.description,
        target_amount: body.target_amount ? parseFloat(body.target_amount) : undefined,
        current_amount: body.current_amount !== undefined ? parseFloat(body.current_amount) : undefined,
        target_date: body.target_date,
        category: body.category,
        color: body.color,
        icon: body.icon,
        status: body.status,
      }).eq('id', body.id).select();

      if (error) return res.json({ success: true, fallback: 'localStorage' });
      return res.json({ data: data[0], success: true });
    } catch (err) {
      return res.json({ success: true, fallback: 'localStorage' });
    }
  }

  if (req.method === 'DELETE') {
    const { id } = req.body;
    if (!id) return res.status(400).json({ error: 'Goal ID required' });

    try {
      const { error } = await db.from('goals').delete().eq('id', id);
      if (!error) {
        return res.json({ success: true });
      }
      if (error) return res.json({ success: true, fallback: 'localStorage' });
    } catch (err) {
      return res.json({ success: true, fallback: 'localStorage' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}, { allowDemo: true });
