// pages/api/chat-debug.js — Debug endpoint to verify AI setup
import fs from 'fs';
import path from 'path';

export default async function handler(req, res) {
  // Only allow in development or with correct secret
  const isDev = process.env.NODE_ENV !== 'production';
  const secret = req.query.secret || req.headers['x-debug-secret'] || '';
  const validSecret = process.env.DEBUG_SECRET || 'dev-debug-123';

  if (!isDev && secret !== validSecret) {
    return res.status(403).json({ error: 'Unauthorized' });
  }

  const now = Date.now();
  const diagnostics = {
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'unknown',
    checks: {},
  };

  // 1. Check GitHub Copilot token from openclaw
  try {
    const tokenPath = path.join(process.env.HOME || '/root', '.openclaw/credentials/github-copilot.token.json');
    diagnostics.checks.copilot_token_path = tokenPath;
    
    if (fs.existsSync(tokenPath)) {
      diagnostics.checks.copilot_token_file = 'EXISTS ✅';
      
      try {
        const fileData = fs.readFileSync(tokenPath, 'utf8');
        const data = JSON.parse(fileData);
        
        if (data.token) {
          diagnostics.checks.copilot_token_field = 'EXISTS ✅';
          
          // Check token format
          if (data.token.startsWith('tid=')) {
            diagnostics.checks.copilot_token_format = 'VALID (starts with tid=) ✅';
          } else {
            diagnostics.checks.copilot_token_format = `⚠️ INVALID format (starts with: ${data.token.substring(0, 10)})`;
          }
          
          // Check expiration
          if (data.expiresAt) {
            const expiresMs = data.expiresAt;
            const expiresDate = new Date(expiresMs);
            const minutesLeft = Math.round((expiresMs - now) / 60000);
            
            if (minutesLeft > 0) {
              diagnostics.checks.copilot_token_expiry = `VALID ✅ (expires in ${minutesLeft} min, at ${expiresDate.toISOString()})`;
            } else {
              diagnostics.checks.copilot_token_expiry = `❌ EXPIRED ${Math.abs(minutesLeft)} min ago (expired at ${expiresDate.toISOString()})`;
            }
          } else {
            diagnostics.checks.copilot_token_expiry = '⚠️ No expiry info in token';
          }
          
          // Return masked token for verification (show only first and last 10 chars)
          const masked = data.token.substring(0, 15) + '...' + data.token.substring(data.token.length - 10);
          diagnostics.checks.copilot_token_masked = masked;
        } else {
          diagnostics.checks.copilot_token_field = '❌ Missing "token" field in JSON';
        }
      } catch (parseErr) {
        diagnostics.checks.copilot_token_parse = `❌ Failed to parse JSON: ${parseErr.message}`;
      }
    } else {
      diagnostics.checks.copilot_token_file = `❌ NOT FOUND at ${tokenPath}`;
    }
  } catch (e) {
    diagnostics.checks.copilot_token_check = `❌ Error checking token: ${e.message}`;
  }

  // 2. Check env variables
  diagnostics.checks.env_github_copilot_token = process.env.GITHUB_COPILOT_TOKEN ? 'SET ✅' : '❌ NOT SET';
  diagnostics.checks.env_openrouter_api_key = process.env.OPENROUTER_API_KEY ? 'SET ✅' : '❌ NOT SET';
  diagnostics.checks.env_openrouter_fallback_key = process.env.OPENROUTER_FALLBACK_KEY ? 'SET ✅' : '❌ NOT SET';
  diagnostics.checks.env_supabase_url = process.env.NEXT_PUBLIC_SUPABASE_URL ? 'SET ✅' : '❌ NOT SET';
  diagnostics.checks.env_supabase_service_role_key = process.env.SUPABASE_SERVICE_ROLE_KEY ? 'SET ✅' : '❌ NOT SET';
  diagnostics.checks.env_vps_proxy_url = process.env.VPS_PROXY_URL ? `SET ✅ (${process.env.VPS_PROXY_URL})` : '❌ NOT SET (will use local Copilot)';
  diagnostics.checks.env_edge_config = process.env.EDGE_CONFIG ? 'SET ✅' : '❌ NOT SET';

  // 3. Test network connectivity
  diagnostics.checks.network_test = 'Testing...';
  try {
    const fetchTest = await Promise.race([
      fetch('https://api.githubcopilot.com/health', { signal: AbortSignal.timeout(5000) }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 5000)),
    ]);
    
    diagnostics.checks.copilot_api_reachable = fetchTest.ok ? 'REACHABLE ✅' : `⚠️ ${fetchTest.status} ${fetchTest.statusText}`;
  } catch (e) {
    diagnostics.checks.copilot_api_reachable = `❌ UNREACHABLE: ${e.message}`;
  }

  // 4. Test OpenRouter
  try {
    const fetchTest = await Promise.race([
      fetch('https://openrouter.ai/api/v1/models', { signal: AbortSignal.timeout(5000) }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 5000)),
    ]);
    
    diagnostics.checks.openrouter_reachable = fetchTest.ok ? 'REACHABLE ✅' : `⚠️ ${fetchTest.status} ${fetchTest.statusText}`;
  } catch (e) {
    diagnostics.checks.openrouter_reachable = `❌ UNREACHABLE: ${e.message}`;
  }

  // 5. Summary & recommendations
  const hasValidCopilot = diagnostics.checks.copilot_token_format?.includes('✅') && 
                         diagnostics.checks.copilot_token_expiry?.includes('✅');
  const hasApiKey = diagnostics.checks.env_openrouter_api_key?.includes('✅');
  
  let status = 'READY ✅';
  const recommendations = [];
  
  if (!hasValidCopilot && !hasApiKey) {
    status = '❌ BROKEN - No AI provider configured';
    recommendations.push('1. Setup GitHub Copilot token at ~/.openclaw/credentials/github-copilot.token.json');
    recommendations.push('2. OR set OPENROUTER_API_KEY environment variable');
  } else if (!hasValidCopilot && hasApiKey) {
    status = '⚠️ PARTIAL - Using OpenRouter fallback (Copilot not configured)';
    recommendations.push('1. Setup GitHub Copilot token to enable primary AI provider');
  } else if (hasValidCopilot) {
    status = '✅ READY - GitHub Copilot configured';
    if (hasApiKey) {
      recommendations.push('Bonus: OpenRouter also configured as backup');
    }
  }

  diagnostics.status = status;
  diagnostics.recommendations = recommendations;

  res.status(200).json(diagnostics);
}
