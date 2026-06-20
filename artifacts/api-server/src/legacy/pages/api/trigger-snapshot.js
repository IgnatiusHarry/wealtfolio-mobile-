// pages/api/trigger-snapshot.js — Manually trigger snapshot creation for testing
export default async function handler(req, res) {
  try {
    console.log('🔄 Manual snapshot trigger');

    // Call the portfolio-snapshot endpoint directly
    const response = await fetch(
      `https://${process.env.VERCEL_URL || 'wealth.ignatiusharry.my.id'}/api/portfolio-snapshot`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      }
    );

    const result = await response.json();
    console.log('Trigger result:', result);

    return res.status(response.status).json({
      message: 'Manual trigger executed',
      result,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Trigger error:', error);
    return res.status(500).json({ 
      error: error.message,
      details: error.toString()
    });
  }
}
