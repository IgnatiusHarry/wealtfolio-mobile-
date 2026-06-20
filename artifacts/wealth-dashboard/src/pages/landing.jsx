import Head from '@/lib/next-shim/head';
import Link from '@/lib/next-shim/link';
import { useEffect, useState } from 'react';
import { Activity, ArrowRight, Bot, Circle, Globe, Sparkles, TrendingUp, Wallet } from 'lucide-react';
import LandingLanguageSwitcher from '../components/LandingLanguageSwitcher';
import { useLandingLanguage } from '../lib/useLandingLanguage';
import { enableDemo } from '../lib/demoMode';

function launchDemo(e) {
  if (e) e.preventDefault();
  enableDemo();
  window.location.href = '/';
}

const COPY = {
  id: {
    meta: {
      title: 'Quantfolio - Satu Dasbor untuk Seluruh Kekayaan Kamu',
      description: 'Satu dashboard untuk pantau uang, investasi, dan insight AI.',
    },
    hero: {
      live: 'Live',
      liveDescription: 'data real, update otomatis',
      titlePrefix: 'Satu dasbor untuk',
      titleHighlight: 'seluruh kekayaan',
      titleSuffix: 'kamu',
      subtitle: 'Pantau cash, investasi, dan aset dalam satu layar. AI bantu baca angkanya.',
      primary: 'Mulai gratis',
      secondary: 'Lihat demo',
      demo: 'Quantfolio Dashboard',
      dummy: 'Contoh data demo. Pakai data asli setelah daftar.',
      insight: 'Health Score 6.5/10. Diversifikasi oke, saham growth masih dominan.',
    },
    chat: {
      kicker: 'Live AI chat preview',
      title: 'Coba chat AI langsung',
      subtitle: 'Klik prompt, lihat jawabannya.',
      typing: 'AI sedang menyiapkan jawaban...',
      quickPrompts: ['Cek kesehatan portfolio', 'Pengeluaran bulan ini aman?', 'Saran alokasi ulang sederhana'],
      welcome: 'Halo! Mau cek health score, spending, atau alokasi?',
      autoReplies: {
        'Cek kesehatan portfolio': 'Skor 6.5/10. Diversifikasi bagus, tapi saham growth masih berat. Coba tambah obligasi 5-8%.',
        'Pengeluaran bulan ini aman?': 'Spending naik 12% dari bulan lalu. Masih aman, tapi target tabungan bisa turun.',
        'Saran alokasi ulang sederhana': 'Kurangi 5% posisi paling volatil. Alihkan ke ETF broad market dan obligasi pendek.',
      },
      fallbackReply: 'Hubungkan akun untuk insight real-time. Saat ini masih mode demo.',
    },
    simulator: {
      kicker: 'Simulator cepat',
      title: 'Coba skenario investasi kamu',
      subtitle: 'Geser angkanya, lihat proyeksi berubah real-time.',
      initial: 'Modal awal',
      monthly: 'Top up per bulan',
      years: 'Horizon (tahun)',
      risk: 'Profil return',
      conservative: 'Konservatif',
      balanced: 'Balanced',
      aggressive: 'Agresif',
      projected: 'Proyeksi nilai akhir',
      growth: 'Estimasi growth',
      note: 'Ini simulasi, bukan jaminan hasil investasi.',
    },
    why: {
      kicker: 'Kenapa Quantfolio',
      title: 'Lebih dari pencatat keuangan',
      subtitle: 'Lihat gambaran utuh, lalu ambil keputusan lebih cepat.',
      items: [
        {
          icon: 'multi',
          title: 'Multi akun & multi aset',
          text: 'Gabungkan bank, saham, reksa dana, obligasi, dan ETF di satu tempat.',
        },
        {
          icon: 'chart',
          title: 'Laporan & grafik otomatis',
          text: 'Grafik portfolio, cashflow, dan spending ter-update otomatis.',
        },
        {
          icon: 'track',
          title: 'Tracking pemasukan & pengeluaran',
          text: 'Catat transaksi cepat, lihat kategori besar, dan pantau net saving.',
        },
        {
          icon: 'ai',
          title: 'AI analisis keuangan personal',
          text: 'AI ringkas kondisi portfolio dan kasih saran yang jelas.',
        },
      ],
    },
    pricing: {
      kicker: 'Pilih plan',
      title: 'Mulai gratis, upgrade kapan saja',
      subtitle: 'Tanpa kartu kredit.',
      plans: [
        {
          name: 'Free',
          price: 'Rp 0',
          unit: '/ bulan',
          description: 'Coba fitur utama dengan data demo.',
          cta: 'Daftar gratis',
          featured: false,
          bullets: [
            'Dashboard & tampilan lengkap',
            'Data dummy portfolio',
            '1 akun pengguna',
            'Data keuangan sendiri',
          ],
        },
        {
          name: 'Pro',
          price: 'Rp 99K',
          unit: '/ bulan',
          description: 'Akses penuh data portfolio dan laporan.',
          cta: 'Coba 14 hari gratis',
          featured: true,
          badge: 'Paling populer',
          bullets: [
            'Semua fitur Free',
            'Data keuangan & portfolio asli',
            'Multi akun & multi aset',
            'Laporan & grafik real',
            'Health Score & Risk Score',
          ],
        },
        {
          name: 'Pro + AI',
          price: 'Rp 199K',
          unit: '/ bulan',
          description: 'Semua fitur Pro + AI insight mendalam.',
          cta: 'Mulai sekarang',
          featured: false,
          bullets: [
            'Semua fitur Pro',
            'AI analisis portfolio personal',
            'Portfolio Health Score otomatis',
            'Identifikasi risiko & rekomendasi',
            'Prioritas support',
          ],
        },
      ],
    },
    final: {
      kicker: 'Gratis selamanya untuk plan dasar',
      title: 'Siap lihat gambaran utuh keuangan kamu?',
      subtitle: 'Daftar cepat. Mulai dari demo, upgrade saat siap.',
      primary: 'Buat akun gratis',
      secondary: 'Tanya kami dulu',
    },
  },
  en: {
    meta: {
      title: 'Quantfolio - One Dashboard for Your Entire Wealth',
      description: 'One dashboard for money, investments, and AI insights.',
    },
    hero: {
      live: 'Live',
      liveDescription: 'real data, auto updates',
      titlePrefix: 'One dashboard for',
      titleHighlight: 'your entire wealth',
      titleSuffix: '',
      subtitle: 'Track cash, investments, and assets in one place. AI helps you read the numbers.',
      primary: 'Start free',
      secondary: 'See demo',
      demo: 'Quantfolio Dashboard',
      dummy: 'Demo data only. Use real data after sign up.',
      insight: 'Health Score 6.5/10. Diversification is decent, growth exposure is still high.',
    },
    chat: {
      kicker: 'Live AI chat preview',
      title: 'Try the AI chat',
      subtitle: 'Tap a prompt and get a fast answer.',
      typing: 'AI is drafting your answer...',
      quickPrompts: ['Check my portfolio health', 'Is this month spending healthy?', 'Simple rebalance suggestion'],
      welcome: 'Hi! Want health score, spending, or rebalance ideas?',
      autoReplies: {
        'Check my portfolio health': 'Score is 6.5/10. Diversification is good, but growth stocks are overweight. Add 5-8% bonds.',
        'Is this month spending healthy?': 'Spending is up 12% vs last month. Still okay, but savings target may soften.',
        'Simple rebalance suggestion': 'Trim 5% from the most volatile position. Rotate to broad ETF and short bonds.',
      },
      fallbackReply: 'Connect your account for real-time insights. This is demo mode.',
    },
    simulator: {
      kicker: 'Quick simulator',
      title: 'Try your investment scenario',
      subtitle: 'Move the sliders and see live projection updates.',
      initial: 'Initial capital',
      monthly: 'Monthly top-up',
      years: 'Horizon (years)',
      risk: 'Return profile',
      conservative: 'Conservative',
      balanced: 'Balanced',
      aggressive: 'Aggressive',
      projected: 'Projected ending value',
      growth: 'Estimated growth',
      note: 'Simulation only, not investment advice.',
    },
    why: {
      kicker: 'Why Quantfolio',
      title: 'More than a finance tracker',
      subtitle: 'See the full picture and decide faster.',
      items: [
        {
          icon: 'multi',
          title: 'Multi-account & multi-asset',
          text: 'Combine bank, stocks, bonds, ETFs, and funds in one place.',
        },
        {
          icon: 'chart',
          title: 'Automated reports & charts',
          text: 'Portfolio, cashflow, and spending charts update automatically.',
        },
        {
          icon: 'track',
          title: 'Income and spending tracking',
          text: 'Track categories, daily cashflow, and savings trend fast.',
        },
        {
          icon: 'ai',
          title: 'Personal AI finance analysis',
          text: 'AI summarizes portfolio risk and gives clear suggestions.',
        },
      ],
    },
    pricing: {
      kicker: 'Choose your plan',
      title: 'Start free, upgrade anytime',
      subtitle: 'No credit card required.',
      plans: [
        {
          name: 'Free',
          price: '$0',
          unit: '/ month',
          description: 'Try core features with demo data.',
          cta: 'Create free account',
          featured: false,
          bullets: ['Full dashboard access', 'Demo portfolio data', '1 user account', 'Personal finance records'],
        },
        {
          name: 'Pro',
          price: '$9',
          unit: '/ month',
          description: 'Full access to real portfolio and reports.',
          cta: 'Try 14 days free',
          featured: true,
          badge: 'Most popular',
          bullets: [
            'Everything in Free',
            'Real portfolio and finance data',
            'Multi-account & multi-asset',
            'Real-time reports',
            'Health Score & Risk Score',
          ],
        },
        {
          name: 'Pro + AI',
          price: '$19',
          unit: '/ month',
          description: 'Everything in Pro plus deeper AI insights.',
          cta: 'Start now',
          featured: false,
          bullets: [
            'Everything in Pro',
            'Personal AI portfolio analysis',
            'Automated health score',
            'Risk detection & recommendations',
            'Priority support',
          ],
        },
      ],
    },
    final: {
      kicker: 'Free forever for base plan',
      title: 'Ready to see your complete financial picture?',
      subtitle: 'Quick signup. Start with demo, upgrade when ready.',
      primary: 'Create free account',
      secondary: 'Talk to us',
    },
  },
};

function renderFeatureIcon(name) {
  if (name === 'multi') return <Wallet size={18} />;
  if (name === 'chart') return <TrendingUp size={18} />;
  if (name === 'track') return <Activity size={18} />;
  return <Sparkles size={18} />;
}

export default function LandingPage() {
  const { language, setLanguage } = useLandingLanguage('id');
  const copy = COPY[language] || COPY.id;
  const chatCopy = copy.chat;
  const simulatorCopy = copy.simulator;
  const [chatMessages, setChatMessages] = useState([{ role: 'bot', text: chatCopy.welcome }]);
  const [isBotTyping, setIsBotTyping] = useState(false);
  const [initialCapital, setInitialCapital] = useState(20000000);
  const [monthlyTopup, setMonthlyTopup] = useState(2500000);
  const [years, setYears] = useState(5);
  const [riskProfile, setRiskProfile] = useState('balanced');

  const annualRateByRisk = {
    conservative: 0.06,
    balanced: 0.1,
    aggressive: 0.14,
  };

  const annualRate = annualRateByRisk[riskProfile] || annualRateByRisk.balanced;
  const monthlyRate = annualRate / 12;
  const totalMonths = years * 12;
  const projectedValue = Math.round(
    initialCapital * Math.pow(1 + monthlyRate, totalMonths)
      + monthlyTopup * ((Math.pow(1 + monthlyRate, totalMonths) - 1) / monthlyRate)
  );
  const contributed = initialCapital + monthlyTopup * totalMonths;
  const growthValue = projectedValue - contributed;

  const formatMoney = (value) => {
    if (language === 'en') {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value / 16000);
    }
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
  };

  useEffect(() => {
    setChatMessages([{ role: 'bot', text: chatCopy.welcome }]);
    setIsBotTyping(false);
  }, [language, chatCopy.welcome]);

  const runPrompt = (prompt) => {
    if (isBotTyping) return;
    const answer = chatCopy.autoReplies[prompt] || chatCopy.fallbackReply;

    setChatMessages((prev) => [...prev, { role: 'user', text: prompt }]);
    setIsBotTyping(true);

    window.setTimeout(() => {
      setChatMessages((prev) => [...prev, { role: 'bot', text: answer }]);
      setIsBotTyping(false);
    }, 900);
  };

  return (
    <>
      <Head>
        <title>{copy.meta.title}</title>
        <meta name="description" content={copy.meta.description} />
        <meta name="robots" content="index,follow" />
      </Head>

      <main style={styles.page}>
        <section style={styles.bgGlowA} />
        <section style={styles.bgGlowB} />

        <div style={styles.shell}>
          <header style={styles.header}>
            <div style={styles.brandRow}>
              <div style={styles.brandMark}>Q</div>
              <div>
                <div style={styles.brandName}>Quantfolio</div>
                <div style={styles.brandSub}>Wealth Dashboard</div>
              </div>
            </div>

            <div style={styles.headerActions}>
              <div style={styles.livePill}>
                <Circle size={10} fill="#67e8f9" color="#67e8f9" />
                <span>{copy.hero.live}</span>
                <span style={styles.liveDivider}>-</span>
                <span style={styles.liveSub}>{copy.hero.liveDescription}</span>
              </div>
              <LandingLanguageSwitcher language={language} onChange={setLanguage} />
            </div>
          </header>

          <section style={styles.heroSection}>
            <h1 style={styles.heroTitle}>
              {copy.hero.titlePrefix}{' '}
              <span style={styles.heroHighlight}>{copy.hero.titleHighlight}</span>{' '}
              {copy.hero.titleSuffix}
            </h1>
            <p style={styles.heroSubtitle}>{copy.hero.subtitle}</p>

            <div style={styles.heroCtaRow}>
              <Link href="/login" style={styles.primaryBtn}>
                {copy.hero.primary}
              </Link>
              <a href="/" onClick={launchDemo} style={styles.secondaryBtn}>
                {copy.hero.secondary}
              </a>
            </div>

            <div style={styles.dashboardMock}>
              <div style={styles.mockTop}>
                <div style={styles.windowDots}>
                  <span style={{ ...styles.dot, background: '#f97316' }} />
                  <span style={{ ...styles.dot, background: '#facc15' }} />
                  <span style={{ ...styles.dot, background: '#22c55e' }} />
                </div>
                <div style={styles.mockTitle}>{copy.hero.demo}</div>
                <div style={styles.mockLive}>Live</div>
              </div>

              <div style={styles.kpiGrid}>
                <div style={styles.kpiCard}>
                  <div style={styles.kpiLabel}>Net worth</div>
                  <div style={styles.kpiValue}>Rp 273,4 jt</div>
                  <div style={styles.kpiUp}>+2.1% bulan ini</div>
                </div>
                <div style={styles.kpiCard}>
                  <div style={styles.kpiLabel}>Cash balance</div>
                  <div style={styles.kpiValue}>Rp 138,9 jt</div>
                  <div style={styles.kpiUp}>14 akun</div>
                </div>
                <div style={styles.kpiCard}>
                  <div style={styles.kpiLabel}>Portfolio investasi</div>
                  <div style={styles.kpiValue}>Rp 134,4 jt</div>
                  <div style={styles.kpiUp}>8 posisi aktif</div>
                </div>
                <div style={styles.kpiCard}>
                  <div style={styles.kpiLabel}>All-time return</div>
                  <div style={{ ...styles.kpiValue, color: '#fb7185' }}>-6.37%</div>
                  <div style={styles.kpiDown}>-Rp 9,1 jt</div>
                </div>
              </div>

              <div style={styles.panelGrid}>
                <div style={styles.panel}>
                  <div style={styles.panelTitle}>Portfolio breakdown</div>
                  <div style={styles.pieRow}>
                    <div style={styles.pieChart} />
                    <div style={styles.legendCol}>
                      <div style={styles.legendItem}>Reksa dana 45%</div>
                      <div style={styles.legendItem}>Saham 35.6%</div>
                      <div style={styles.legendItem}>Obligasi 7.8%</div>
                      <div style={styles.legendItem}>ETF 7.2%</div>
                    </div>
                  </div>
                </div>

                <div style={styles.panel}>
                  <div style={styles.panelTitle}>Daily spending - 30 hari</div>
                  <div style={styles.bars}>
                    {[20, 14, 28, 16, 40, 24, 52, 33, 27].map((h, i) => (
                      <span key={`bar-${i}`} style={{ ...styles.bar, height: `${h}%` }} />
                    ))}
                  </div>
                </div>
              </div>

              <div style={styles.insightBox}>
                <div style={styles.insightHead}>
                  <Sparkles size={14} />
                  AI Intelligence - analisis portfolio kamu
                </div>
                <p style={styles.insightText}>{copy.hero.insight}</p>
              </div>

              <div style={styles.dummyLabel}>{copy.hero.dummy}</div>
            </div>
          </section>

          <section style={styles.section}>
            <div style={styles.sectionKicker}>{chatCopy.kicker}</div>
            <h2 style={styles.sectionTitle}>{chatCopy.title}</h2>
            <p style={styles.sectionSubtitle}>{chatCopy.subtitle}</p>

            <div style={styles.chatShowcaseGrid}>
              <article style={styles.chatCard}>
                <div style={styles.chatHeader}>
                  <div style={styles.chatHeaderLeft}>
                    <div style={styles.chatBotBadge}>
                      <Bot size={15} />
                    </div>
                    <div>
                      <div style={styles.chatBotName}>Quantfolio AI</div>
                      <div style={styles.chatBotState}>online</div>
                    </div>
                  </div>
                  <div style={styles.mockLive}>live</div>
                </div>

                <div style={styles.chatBody}>
                  {chatMessages.map((message, index) => (
                    <div key={`chat-${index}-${message.role}`} style={message.role === 'user' ? styles.userBubbleWrap : styles.botBubbleWrap}>
                      <div style={message.role === 'user' ? styles.userBubble : styles.botBubble}>{message.text}</div>
                    </div>
                  ))}

                  {isBotTyping ? (
                    <div style={styles.botBubbleWrap}>
                      <div style={styles.botBubbleTyping}>{chatCopy.typing}</div>
                    </div>
                  ) : null}
                </div>

                <div style={styles.promptRow}>
                  {chatCopy.quickPrompts.map((prompt) => (
                    <button key={prompt} type="button" style={styles.promptBtn} onClick={() => runPrompt(prompt)}>
                      {prompt}
                    </button>
                  ))}
                </div>
              </article>
            </div>
          </section>

          <section style={styles.section}>
            <div style={styles.sectionKicker}>{simulatorCopy.kicker}</div>
            <h2 style={styles.sectionTitle}>{simulatorCopy.title}</h2>
            <p style={styles.sectionSubtitle}>{simulatorCopy.subtitle}</p>

            <div style={styles.simulatorCard}>
              <div style={styles.simulatorControls}>
                <label style={styles.simControlLabel}>
                  <span>{simulatorCopy.initial}</span>
                  <strong>{formatMoney(initialCapital)}</strong>
                </label>
                <input
                  type="range"
                  min={5000000}
                  max={300000000}
                  step={1000000}
                  value={initialCapital}
                  onChange={(e) => setInitialCapital(Number(e.target.value))}
                  style={styles.rangeInput}
                />

                <label style={styles.simControlLabel}>
                  <span>{simulatorCopy.monthly}</span>
                  <strong>{formatMoney(monthlyTopup)}</strong>
                </label>
                <input
                  type="range"
                  min={500000}
                  max={15000000}
                  step={100000}
                  value={monthlyTopup}
                  onChange={(e) => setMonthlyTopup(Number(e.target.value))}
                  style={styles.rangeInput}
                />

                <label style={styles.simControlLabel}>
                  <span>{simulatorCopy.years}</span>
                  <strong>{years}</strong>
                </label>
                <input
                  type="range"
                  min={1}
                  max={20}
                  step={1}
                  value={years}
                  onChange={(e) => setYears(Number(e.target.value))}
                  style={styles.rangeInput}
                />

                <div style={styles.simRiskRow}>
                  <span style={styles.simRiskLabel}>{simulatorCopy.risk}</span>
                  <div style={styles.riskButtonsWrap}>
                    <button type="button" style={riskProfile === 'conservative' ? styles.riskBtnActive : styles.riskBtn} onClick={() => setRiskProfile('conservative')}>
                      {simulatorCopy.conservative}
                    </button>
                    <button type="button" style={riskProfile === 'balanced' ? styles.riskBtnActive : styles.riskBtn} onClick={() => setRiskProfile('balanced')}>
                      {simulatorCopy.balanced}
                    </button>
                    <button type="button" style={riskProfile === 'aggressive' ? styles.riskBtnActive : styles.riskBtn} onClick={() => setRiskProfile('aggressive')}>
                      {simulatorCopy.aggressive}
                    </button>
                  </div>
                </div>
              </div>

              <div style={styles.simulatorResult}>
                <div style={styles.simResultLabel}>{simulatorCopy.projected}</div>
                <div style={styles.simResultValue}>{formatMoney(projectedValue)}</div>
                <div style={styles.simResultMeta}>
                  {simulatorCopy.growth}: <strong>{formatMoney(growthValue)}</strong>
                </div>
                <div style={styles.simResultNote}>{simulatorCopy.note}</div>
              </div>
            </div>
          </section>

          <section style={styles.section}>
            <div style={styles.sectionKicker}>{copy.why.kicker}</div>
            <h2 style={styles.sectionTitle}>{copy.why.title}</h2>
            <p style={styles.sectionSubtitle}>{copy.why.subtitle}</p>

            <div style={styles.featureGrid}>
              {copy.why.items.map((item) => (
                <article key={item.title} style={styles.featureCard}>
                  <div style={styles.featureIcon}>{renderFeatureIcon(item.icon)}</div>
                  <h3 style={styles.featureTitle}>{item.title}</h3>
                  <p style={styles.featureText}>{item.text}</p>
                </article>
              ))}
            </div>
          </section>

          <section id="pricing" style={styles.section}>
            <div style={styles.sectionKicker}>{copy.pricing.kicker}</div>
            <h2 style={styles.sectionTitle}>{copy.pricing.title}</h2>
            <p style={styles.sectionSubtitle}>{copy.pricing.subtitle}</p>

            <div style={styles.priceGrid}>
              {copy.pricing.plans.map((plan) => (
                <article key={plan.name} style={plan.featured ? styles.priceCardFeatured : styles.priceCard}>
                  {plan.badge ? <div style={styles.planBadge}>{plan.badge}</div> : null}
                  <div style={styles.planName}>{plan.name}</div>
                  <div style={styles.planPriceWrap}>
                    <span style={styles.planPrice}>{plan.price}</span>
                    <span style={styles.planUnit}>{plan.unit}</span>
                  </div>
                  <p style={styles.planDescription}>{plan.description}</p>

                  <ul style={styles.planList}>
                    {plan.bullets.map((bullet) => (
                      <li key={`${plan.name}-${bullet}`} style={styles.planBullet}>
                        <span style={styles.bulletDot}>●</span>
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>

                  <Link href="/login" style={plan.featured ? styles.planCtaFeatured : styles.planCta}>
                    {plan.cta}
                  </Link>
                </article>
              ))}
            </div>
          </section>

          <section style={styles.finalCta}>
            <div style={styles.sectionKicker}>{copy.final.kicker}</div>
            <h2 style={{ ...styles.sectionTitle, marginBottom: 10 }}>{copy.final.title}</h2>
            <p style={{ ...styles.sectionSubtitle, maxWidth: 760 }}>{copy.final.subtitle}</p>

            <div style={styles.heroCtaRow}>
              <Link href="/login" style={styles.primaryBtn}>
                {copy.final.primary}
                <ArrowRight size={16} />
              </Link>
              <a href="mailto:hello@quantfolio.id" style={styles.secondaryBtn}>
                <Globe size={15} />
                {copy.final.secondary}
              </a>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    background:
      'radial-gradient(circle at 20% 0%, rgba(61,58,146,0.28), transparent 33%), radial-gradient(circle at 85% 10%, rgba(34,211,238,0.12), transparent 35%), linear-gradient(180deg, #04050b 0%, #060915 55%, #03040a 100%)',
    color: '#e5e7eb',
    fontFamily: "'Space Grotesk', 'Inter', sans-serif",
    padding: '20px 16px 64px',
    position: 'relative',
    overflow: 'hidden',
  },
  bgGlowA: {
    position: 'absolute',
    width: 520,
    height: 520,
    borderRadius: '50%',
    right: -160,
    top: -220,
    background: 'radial-gradient(circle, rgba(129,140,248,0.25), transparent 70%)',
    pointerEvents: 'none',
  },
  bgGlowB: {
    position: 'absolute',
    width: 360,
    height: 360,
    borderRadius: '50%',
    left: -120,
    top: 220,
    background: 'radial-gradient(circle, rgba(34,211,238,0.18), transparent 70%)',
    pointerEvents: 'none',
  },
  shell: {
    maxWidth: 1100,
    margin: '0 auto',
    position: 'relative',
    zIndex: 2,
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
    alignItems: 'center',
    marginBottom: 32,
  },
  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  brandRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  brandMark: {
    width: 38,
    height: 38,
    borderRadius: 12,
    background: 'linear-gradient(145deg, #635bff, #3fd1ff)',
    color: '#020617',
    fontWeight: 900,
    display: 'grid',
    placeItems: 'center',
    boxShadow: '0 12px 24px rgba(99,91,255,0.45)',
  },
  brandName: {
    fontWeight: 800,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    fontSize: 12,
  },
  brandSub: {
    fontSize: 12,
    color: 'rgba(203,213,225,0.72)',
  },
  livePill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    padding: '6px 12px',
    border: '1px solid rgba(129,140,248,0.4)',
    borderRadius: 999,
    background: 'rgba(99,91,255,0.12)',
    fontSize: 12,
    color: '#dbeafe',
  },
  liveDivider: { color: 'rgba(203,213,225,0.5)' },
  liveSub: { color: 'rgba(203,213,225,0.8)' },
  heroSection: {
    textAlign: 'center',
    marginBottom: 64,
  },
  heroTitle: {
    margin: '10px auto 10px',
    fontSize: 'clamp(36px, 6vw, 62px)',
    lineHeight: 1.05,
    maxWidth: 860,
    letterSpacing: '-0.04em',
    color: '#f8fafc',
  },
  heroHighlight: {
    background: 'linear-gradient(140deg, #8b8cff, #a78bfa)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  heroSubtitle: {
    margin: '0 auto',
    maxWidth: 780,
    color: 'rgba(203,213,225,0.86)',
    lineHeight: 1.8,
    fontSize: 'clamp(14px, 2vw, 22px)',
  },
  heroCtaRow: {
    display: 'flex',
    justifyContent: 'center',
    gap: 12,
    flexWrap: 'wrap',
    marginTop: 24,
  },
  primaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 10,
    background: '#f8fafc',
    color: '#0f172a',
    textDecoration: 'none',
    borderRadius: 12,
    padding: '12px 18px',
    fontWeight: 700,
    border: '1px solid rgba(226,232,240,0.85)',
  },
  secondaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 10,
    background: 'transparent',
    color: '#e2e8f0',
    textDecoration: 'none',
    borderRadius: 12,
    padding: '12px 18px',
    border: '1px solid rgba(100,116,139,0.5)',
  },
  dashboardMock: {
    marginTop: 34,
    borderRadius: 16,
    border: '1px solid rgba(71,85,105,0.5)',
    background: 'linear-gradient(180deg, rgba(15,23,42,0.85), rgba(12,18,33,0.92))',
    boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
    padding: 14,
    textAlign: 'left',
  },
  mockTop: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  windowDots: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
  },
  mockTitle: {
    fontSize: 12,
    color: '#94a3b8',
    flex: 1,
    marginLeft: 10,
  },
  mockLive: {
    fontSize: 11,
    color: '#4ade80',
    border: '1px solid rgba(74,222,128,0.4)',
    padding: '2px 8px',
    borderRadius: 999,
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
    gap: 10,
    marginBottom: 10,
  },
  kpiCard: {
    background: 'rgba(15,23,42,0.78)',
    border: '1px solid rgba(71,85,105,0.35)',
    borderRadius: 12,
    padding: 10,
  },
  kpiLabel: {
    fontSize: 11,
    color: '#94a3b8',
    marginBottom: 4,
  },
  kpiValue: {
    fontSize: 20,
    lineHeight: 1.1,
    fontWeight: 700,
    color: '#f8fafc',
    marginBottom: 2,
  },
  kpiUp: {
    fontSize: 12,
    color: '#4ade80',
  },
  kpiDown: {
    fontSize: 12,
    color: '#fb7185',
  },
  panelGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: 10,
    marginBottom: 10,
  },
  panel: {
    background: 'rgba(15,23,42,0.72)',
    border: '1px solid rgba(71,85,105,0.35)',
    borderRadius: 12,
    padding: 10,
  },
  panelTitle: {
    color: '#94a3b8',
    fontSize: 12,
    marginBottom: 10,
  },
  pieRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  pieChart: {
    width: 76,
    height: 76,
    borderRadius: '50%',
    background: 'conic-gradient(#a78bfa 0 45%, #60a5fa 45% 80%, #f59e0b 80% 92%, #10b981 92% 100%)',
  },
  legendCol: {
    display: 'grid',
    gap: 4,
    minWidth: 130,
  },
  legendItem: {
    fontSize: 12,
    color: '#cbd5e1',
  },
  bars: {
    height: 86,
    display: 'flex',
    alignItems: 'flex-end',
    gap: 6,
  },
  bar: {
    display: 'inline-block',
    width: 22,
    borderRadius: 4,
    background: 'linear-gradient(180deg, #f87171, #ef4444)',
    opacity: 0.9,
  },
  insightBox: {
    borderRadius: 10,
    border: '1px solid rgba(129,140,248,0.42)',
    background: 'rgba(99,91,255,0.08)',
    padding: 10,
  },
  insightHead: {
    fontSize: 12,
    color: '#c4b5fd',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  insightText: {
    margin: 0,
    fontSize: 12,
    lineHeight: 1.6,
    color: '#d1d5db',
  },
  dummyLabel: {
    marginTop: 10,
    color: '#94a3b8',
    fontSize: 11,
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  section: {
    marginTop: 40,
    paddingTop: 28,
    borderTop: '1px solid rgba(71,85,105,0.35)',
  },
  sectionKicker: {
    textTransform: 'uppercase',
    letterSpacing: '0.12em',
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    margin: 0,
    textAlign: 'center',
    color: '#f8fafc',
    fontSize: 'clamp(28px, 4vw, 48px)',
    lineHeight: 1.1,
    letterSpacing: '-0.03em',
  },
  sectionSubtitle: {
    margin: '12px auto 0',
    maxWidth: 760,
    textAlign: 'center',
    color: '#cbd5e1',
    lineHeight: 1.7,
  },
  featureGrid: {
    marginTop: 26,
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: 12,
  },
  featureCard: {
    borderRadius: 14,
    border: '1px solid rgba(71,85,105,0.42)',
    background: 'linear-gradient(180deg, rgba(15,23,42,0.8), rgba(11,15,30,0.88))',
    padding: 16,
    minHeight: 180,
  },
  featureIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    background: 'rgba(99,91,255,0.18)',
    color: '#c4b5fd',
    display: 'grid',
    placeItems: 'center',
    marginBottom: 12,
  },
  featureTitle: {
    margin: '0 0 8px',
    color: '#f8fafc',
    fontSize: 22,
    lineHeight: 1.18,
  },
  featureText: {
    margin: 0,
    color: '#cbd5e1',
    lineHeight: 1.7,
    fontSize: 14,
  },
  chatShowcaseGrid: {
    marginTop: 24,
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    justifyItems: 'center',
  },
  chatCard: {
    width: 'min(820px, 100%)',
    borderRadius: 16,
    border: '1px solid rgba(99,102,241,0.45)',
    background: 'linear-gradient(180deg, rgba(22,28,48,0.9), rgba(11,15,30,0.95))',
    boxShadow: '0 20px 44px rgba(9,12,28,0.55)',
    padding: 14,
  },
  chatHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid rgba(71,85,105,0.45)',
    paddingBottom: 10,
    marginBottom: 12,
    gap: 10,
  },
  chatHeaderLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  chatBotBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    background: 'rgba(99,102,241,0.3)',
    color: '#e0e7ff',
    display: 'grid',
    placeItems: 'center',
  },
  chatBotName: {
    fontSize: 13,
    color: '#f8fafc',
    fontWeight: 700,
  },
  chatBotState: {
    fontSize: 11,
    color: '#86efac',
  },
  chatBody: {
    display: 'grid',
    gap: 10,
    minHeight: 220,
    maxHeight: 300,
    overflowY: 'auto',
    paddingRight: 2,
  },
  botBubbleWrap: {
    display: 'flex',
    justifyContent: 'flex-start',
  },
  userBubbleWrap: {
    display: 'flex',
    justifyContent: 'flex-end',
  },
  botBubble: {
    maxWidth: '78%',
    borderRadius: '12px 12px 12px 4px',
    background: 'rgba(51,65,85,0.6)',
    border: '1px solid rgba(100,116,139,0.5)',
    color: '#dbeafe',
    fontSize: 13,
    lineHeight: 1.55,
    padding: '10px 12px',
  },
  botBubbleTyping: {
    maxWidth: '78%',
    borderRadius: '12px 12px 12px 4px',
    background: 'rgba(51,65,85,0.5)',
    border: '1px dashed rgba(148,163,184,0.6)',
    color: '#cbd5e1',
    fontSize: 12,
    lineHeight: 1.5,
    padding: '9px 12px',
  },
  userBubble: {
    maxWidth: '78%',
    borderRadius: '12px 12px 4px 12px',
    background: 'linear-gradient(140deg, #6366f1, #818cf8)',
    color: '#eef2ff',
    fontSize: 13,
    lineHeight: 1.55,
    padding: '10px 12px',
  },
  promptRow: {
    borderTop: '1px solid rgba(71,85,105,0.45)',
    marginTop: 12,
    paddingTop: 12,
    display: 'flex',
    gap: 8,
    flexWrap: 'wrap',
  },
  promptBtn: {
    border: '1px solid rgba(99,102,241,0.55)',
    background: 'rgba(99,102,241,0.14)',
    color: '#dbeafe',
    padding: '8px 10px',
    borderRadius: 999,
    fontSize: 12,
    cursor: 'pointer',
  },
  simulatorCard: {
    marginTop: 24,
    borderRadius: 16,
    border: '1px solid rgba(99,102,241,0.4)',
    background: 'linear-gradient(180deg, rgba(22,28,48,0.88), rgba(10,15,28,0.92))',
    padding: 16,
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: 16,
  },
  simulatorControls: {
    display: 'grid',
    gap: 10,
  },
  simControlLabel: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: 13,
    color: '#cbd5e1',
  },
  rangeInput: {
    width: '100%',
    accentColor: '#818cf8',
  },
  simRiskRow: {
    marginTop: 4,
    display: 'grid',
    gap: 8,
  },
  simRiskLabel: {
    fontSize: 12,
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: '0.1em',
  },
  riskButtonsWrap: {
    display: 'flex',
    gap: 8,
    flexWrap: 'wrap',
  },
  riskBtn: {
    border: '1px solid rgba(100,116,139,0.55)',
    background: 'rgba(30,41,59,0.45)',
    color: '#dbeafe',
    borderRadius: 999,
    padding: '7px 10px',
    fontSize: 12,
    cursor: 'pointer',
  },
  riskBtnActive: {
    border: '1px solid rgba(129,140,248,0.9)',
    background: 'rgba(99,102,241,0.32)',
    color: '#eef2ff',
    borderRadius: 999,
    padding: '7px 10px',
    fontSize: 12,
    cursor: 'pointer',
    fontWeight: 700,
  },
  simulatorResult: {
    borderRadius: 14,
    border: '1px solid rgba(71,85,105,0.5)',
    background: 'rgba(15,23,42,0.72)',
    padding: 14,
    display: 'grid',
    alignContent: 'start',
    gap: 8,
  },
  simResultLabel: {
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: '0.1em',
    color: '#94a3b8',
  },
  simResultValue: {
    fontSize: 'clamp(26px, 4vw, 38px)',
    lineHeight: 1,
    color: '#f8fafc',
    letterSpacing: '-0.03em',
    fontWeight: 800,
  },
  simResultMeta: {
    color: '#86efac',
    fontSize: 13,
  },
  simResultNote: {
    marginTop: 4,
    color: '#94a3b8',
    fontSize: 12,
    lineHeight: 1.5,
  },
  priceGrid: {
    marginTop: 26,
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: 12,
    alignItems: 'stretch',
  },
  priceCard: {
    borderRadius: 16,
    border: '1px solid rgba(71,85,105,0.45)',
    background: 'rgba(15,23,42,0.72)',
    padding: 16,
    display: 'flex',
    flexDirection: 'column',
  },
  priceCardFeatured: {
    borderRadius: 16,
    border: '1px solid rgba(165,180,252,0.85)',
    background: 'linear-gradient(180deg, rgba(49,46,129,0.35), rgba(15,23,42,0.85))',
    padding: 16,
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 16px 40px rgba(79,70,229,0.2)',
  },
  planBadge: {
    display: 'inline-flex',
    width: 'fit-content',
    borderRadius: 999,
    padding: '4px 10px',
    fontSize: 11,
    color: '#e0e7ff',
    border: '1px solid rgba(165,180,252,0.6)',
    background: 'rgba(99,102,241,0.3)',
    marginBottom: 12,
  },
  planName: {
    color: '#e2e8f0',
    fontSize: 14,
    marginBottom: 10,
  },
  planPriceWrap: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 6,
    marginBottom: 8,
  },
  planPrice: {
    color: '#f8fafc',
    fontSize: 46,
    lineHeight: 0.95,
    letterSpacing: '-0.04em',
    fontWeight: 700,
  },
  planUnit: {
    color: '#94a3b8',
    fontSize: 14,
  },
  planDescription: {
    margin: '0 0 12px',
    color: '#cbd5e1',
    minHeight: 54,
    lineHeight: 1.55,
    fontSize: 14,
  },
  planList: {
    listStyle: 'none',
    padding: 0,
    margin: '0 0 16px',
    display: 'grid',
    gap: 8,
    flexGrow: 1,
  },
  planBullet: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    color: '#dbeafe',
    fontSize: 13,
    lineHeight: 1.5,
  },
  bulletDot: {
    color: '#22c55e',
    marginTop: 1,
  },
  planCta: {
    textDecoration: 'none',
    color: '#f8fafc',
    border: '1px solid rgba(100,116,139,0.62)',
    borderRadius: 10,
    padding: '10px 14px',
    textAlign: 'center',
    fontWeight: 600,
  },
  planCtaFeatured: {
    textDecoration: 'none',
    color: '#0f172a',
    background: '#f8fafc',
    border: '1px solid rgba(226,232,240,0.8)',
    borderRadius: 10,
    padding: '10px 14px',
    textAlign: 'center',
    fontWeight: 700,
  },
  finalCta: {
    marginTop: 34,
    padding: 24,
    borderRadius: 16,
    border: '1px solid rgba(71,85,105,0.45)',
    background: 'linear-gradient(180deg, rgba(15,23,42,0.8), rgba(8,13,26,0.92))',
  },
};
