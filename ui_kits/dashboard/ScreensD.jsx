/* Screens: Year Comparison + Forecast → window.{YearScreen, ForecastScreen}
   2 years: 2568 (12mo actual) vs 2569 (actual months). Forecast projects 2569 year-end. */
(function () {
  const NS = window.VantageSalesIntelligenceDesignSystem_a75d0a;
  const { Card, KpiCard, DeltaBadge, DataTable, LineChart, SegmentedControl, Badge, RankBar } = NS;
  const Icon = window.Icon;
  const { fmt } = window.VUtil;
  const { Grid } = window;
  const viewFor = window.viewFor || function(f){ return window.VDATA; };
  const D = window.VDATA;
  const NACT = D.NACT;

  function useMeasure() {
    const ref = React.useRef(null);
    const [w, setW] = React.useState(720);
    React.useEffect(() => {
      if (!ref.current) return;
      const ro = new ResizeObserver((e) => { const cw = e[0].contentRect.width; if (cw > 0) setW(cw); });
      ro.observe(ref.current);
      return () => ro.disconnect();
    }, []);
    return [ref, w];
  }

  // ---------- Year Comparison (dynamic over all years in D.YEARS) ----------
  function YearScreen({ filters }) {
    const [metric, setMetric] = React.useState('value');
    const FULL = window.VDATA || {};

    // ตัวกรองเดือน: รองรับหลายเดือน
    const _isAllM = !filters || !filters.month || filters.month === 'all' || filters.month === '';
    const _selIdx = _isAllM ? null : String(filters.month).split(',').map(Number).filter((x) => !isNaN(x) && x >= 0 && x < 12).sort((a, b) => a - b);
    const _labels = _selIdx ? _selIdx.map((i) => (FULL.TH_MONTHS || [])[i] || '') : (FULL.TH_MONTHS || []);

    // apply month filter to every year's array
    const _rawByYear = metric === 'value' ? (FULL.valueByYear || {}) : (FULL.volumeByYear || {});
    const src = {};
    (FULL.YEARS || []).forEach((y) => {
      const arr = _rawByYear[y] || [];
      src[y] = _selIdx ? _selIdx.map((i) => (arr[i] != null ? arr[i] : null)) : arr;
    });

    const unit = metric === 'value' ? 'บาท' : 'Kg';
    const _vfmt = metric === 'value' ? (n) => fmt.dec1(n / 1e6) : (n) => Math.round(n * 1000).toLocaleString('en-US');
    const kfmt = metric === 'value' ? (n) => Math.round(n).toLocaleString('en-US') : (n) => Math.round(n * 1000).toLocaleString('en-US');

    const monthsOf = (y) => (src[y] || []).filter((v) => v != null && +v > 0).length;
    const _selYear = filters && filters.year ? String(filters.year) : null;
    const years = (FULL.YEARS || []).filter((y) => Array.isArray(src[y]) && monthsOf(y) > 0 && (!_selYear || +y <= +_selYear));
    const latest = years[years.length - 1];
    const prev = years[years.length - 2];

    const cmp = years.length ? Math.min(...years.map(monthsOf)) : 0;
    const sumN = (y, n) => (src[y] || []).slice(0, n).reduce((s, v) => s + (+v || 0), 0);
    const sumFull = (y) => (_rawByYear[y] || []).reduce((s, v) => s + (+v || 0), 0);
    const nMFull = (y) => (_rawByYear[y] || []).filter((v) => v != null && +v > 0).length;

    const sumSel = (y) => (src[y] || []).reduce((s, v) => s + (+v || 0), 0);
    // ยอดรวมที่แสดงใน KPI = เต็มทั้งปีของแต่ละปี (ถ้าเลือกบางเดือน = รวมเฉพาะเดือนที่เลือก)
    const tLatest = _isAllM ? sumFull(latest) : sumSel(latest);
    const tPrev = prev ? (_isAllM ? sumFull(prev) : sumSel(prev)) : 0;
    // ยอดสำหรับคำนวณ %YoY = เทียบเฉพาะช่วงเดือนที่ทุกปีมีข้อมูลเท่ากัน (apples-to-apples)
    const cmpLatest = _isAllM ? sumN(latest, cmp) : sumSel(latest);
    const cmpPrev = prev ? (_isAllM ? sumN(prev, cmp) : sumSel(prev)) : 0;
    const yoy = cmpPrev ? +((cmpLatest / cmpPrev - 1) * 100).toFixed(1) : 0;
    const _cmpNote = _isAllM && years.length > 1 && cmp < 12 ? ` (YoY เทียบ ${cmp} เดือนแรกที่ทุกปีมีครบ)` : '';

    const chartLen = _selIdx ? _selIdx.length : 12;
    const chartLabels = _labels.slice(0, chartLen);
    const yearColor = (i) => i === years.length - 1 ? 'var(--viz-1)' : `var(--viz-${((years.length - 1 - i) % 6) + 2})`;
    const series = years.map((y, i) => ({
      name: 'ปี ' + y, data: (src[y] || []).slice(0, chartLen).map((v) => v == null ? null : (metric === 'value' ? Math.round(v) : v)),
      color: yearColor(i), type: i === years.length - 1 ? 'area' : 'line',
    }));

    const tableLen = _selIdx ? _selIdx.length : 12;
    const rows = _labels.slice(0, tableLen).map((m, i) => {
      const row = { month: m };
      years.forEach((y) => { row['y' + y] = (src[y] || [])[i]; });
      row.yoy = (prev && (src[prev] || [])[i] != null && +src[prev][i] > 0 && (src[latest] || [])[i] != null && +src[latest][i] > 0)
        ? +((src[latest][i] / src[prev][i] - 1) * 100).toFixed(1) : null;
      return row;
    });

    const annual = years.map((y, i) => {
      const cmpT = sumN(y, cmp), full = sumFull(y), nM = nMFull(y);
      const py = years[i - 1];
      const stepYoY = py ? +((cmpT / sumN(py, cmp) - 1) * 100).toFixed(1) : null;
      return { year: y, cmpT, full, nM, stepYoY };
    });

    const _monLabel = _isAllM ? 'ทุกเดือน' : (_selIdx.length === 1 ? _labels[0] : `${_selIdx.length} เดือน (${_labels.join(', ')})`);

    // ---------- บทวิเคราะห์อัตโนมัติ ----------
    const fv = (n) => metric === 'value' ? fmt.dec1(n / 1e6) + ' ลบ.' : Math.round(n * 1000).toLocaleString('en-US') + ' Kg';
    const valid = rows.map((r, i) => ({ v: r['y' + latest], i })).filter((o) => o.v != null && +o.v > 0);
    const insights = [];
    if (valid.length) {
      if (prev) {
        const diff = cmpLatest - cmpPrev;
        insights.push({ tone: yoy >= 0 ? 'positive' : 'negative', icon: yoy >= 0 ? 'trending-up' : 'trending-down', text: `ยอดรวม ${_monLabel} ของปี ${latest} ${yoy >= 0 ? 'เติบโต' : 'ลดลง'} ${fmt.pct(yoy)} เทียบปี ${prev} — ${fv(cmpLatest)} เทียบ ${fv(cmpPrev)} (${diff >= 0 ? 'เพิ่มขึ้น' : 'ลดลง'} ${fv(Math.abs(diff))})${_cmpNote}` });
        if (_cmpNote) insights.push({ tone: 'info', icon: 'calendar', text: `ยอดเต็มทั้งปี: ปี ${latest} = ${fv(tLatest)} (${nMFull(latest)} เดือน) · ปี ${prev} = ${fv(tPrev)} (${nMFull(prev)} เดือน)` });
      }
      const sortedT = annual.map((a) => a.cmpT).slice().sort((x, y) => y - x);
      const rank = sortedT.indexOf(cmpLatest) + 1;
      insights.push({ tone: rank === 1 ? 'positive' : 'info', icon: 'award', text: rank === 1 ? `ปี ${latest} ทำยอด ${_monLabel} สูงสุดในรอบ ${years.length} ปีที่นำมาเทียบ` : `ปี ${latest} อยู่อันดับ ${rank} จาก ${years.length} ปี ในช่วง ${_monLabel}` });
      const peak = valid.reduce((a, b) => (b.v > a.v ? b : a));
      const trough = valid.reduce((a, b) => (b.v < a.v ? b : a));
      insights.push({ tone: 'info', icon: 'bar-chart-2', text: `เดือนที่ทำยอดสูงสุดคือ ${rows[peak.i].month} (${fv(peak.v)}) ส่วนต่ำสุดคือ ${rows[trough.i].month} (${fv(trough.v)})` });
      if (prev) {
        const yv = rows.filter((r) => r.yoy != null && isFinite(r.yoy));
        if (yv.length) {
          const best = yv.reduce((a, b) => (b.yoy > a.yoy ? b : a));
          const worst = yv.reduce((a, b) => (b.yoy < a.yoy ? b : a));
          insights.push({ tone: best.yoy >= 0 ? 'positive' : 'negative', icon: 'activity', text: `เทียบรายเดือนกับปี ${prev}: ${best.month} โตเด่นสุด (${fmt.pct(best.yoy)}) ขณะที่ ${worst.month} อ่อนสุด (${fmt.pct(worst.yoy)})` });
        }
      }
      if (valid.length >= 2) {
        const first = valid[0], last = valid[valid.length - 1];
        const mo = first.v ? +((last.v / first.v - 1) * 100).toFixed(1) : 0;
        insights.push({ tone: mo >= 0 ? 'positive' : 'warning', icon: mo >= 0 ? 'trending-up' : 'trending-down', text: `โมเมนตัมภายในปี ${latest}: เดือน ${rows[last.i].month} ${mo >= 0 ? 'สูงกว่า' : 'ต่ำกว่า'} ${rows[first.i].month} ${fmt.pct(mo)}` });
      }
    }
    const toneColor = (t) => t === 'positive' ? 'var(--positive)' : t === 'negative' ? 'var(--negative)' : t === 'warning' ? 'var(--warning)' : 'var(--accent)';

    return (
      <div>
        <Grid min={160} gap={12} style={{ marginBottom: 16 }}>
          <KpiCard label={`รวม ${latest} · ${_monLabel}`} value={kfmt(tLatest)} unit={unit} delta={yoy} deltaSuffix=" YoY" accent />
          {prev && <KpiCard label={`รวม ${prev} · ${_monLabel}`} value={kfmt(tPrev)} unit={unit} />}
          <KpiCard label="YoY Growth" value={fmt.pct(yoy).replace('%', '')} unit="%" delta={yoy} icon={<Icon name="activity" size={15} />} />
          <KpiCard label={`จำนวนปีที่เทียบ`} value={String(years.length)} unit="ปี" icon={<Icon name="calendar" size={15} />} />
        </Grid>

        <Card title={`เปรียบเทียบยอดขายรายปี (${years.join(' · ')})`} subtitle={`${metric === 'value' ? 'มูลค่า (ลบ.)' : 'ปริมาณ (พัน Kg)'} · รายเดือน · ${_monLabel}`}
          actions={<SegmentedControl size="sm" value={metric} onChange={setMetric} options={[{value:'value',label:'มูลค่า'},{value:'volume',label:'ปริมาณ'}]} />}>
          <LineChart height={300} labels={chartLabels} yFormat={(v) => metric === 'value' ? fmt.dec1(v/1e6) : fmt.int(v)} showDots series={series} />
        </Card>

        {insights.length > 0 && (
          <Card title="บทวิเคราะห์อัตโนมัติ" subtitle={`สรุปจากข้อมูลจริง · อัปเดตตาม${metric === 'value' ? 'มูลค่า' : 'ปริมาณ'}และตัวกรอง`} style={{ marginTop: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {insights.map((it, i) => {
                const c = toneColor(it.tone);
                return (
                  <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 12px', background: 'var(--surface-1)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', borderLeft: `3px solid ${c}` }}>
                    <span style={{ color: c, flex: '0 0 auto', marginTop: 1 }}><Icon name={it.icon} size={16} /></span>
                    <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{it.text}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        <Grid cols={2} gap={16} style={{ marginTop: 16 }}>
          <Card title="สรุปรายปี" subtitle={`รวม ${_monLabel} · หน่วย ${metric === 'value' ? 'ลบ.' : 'Kg'}`} padding="none">
            <DataTable rows={annual} sortable={false} rowKey={(r) => r.year}
              columns={[
                { key: 'year', header: 'ปี', render: (r) => <span style={{ fontWeight: 500 }}>{r.year}</span> },
                { key: 'cmpT', header: _monLabel, numeric: true, render: (r) => _vfmt(r.cmpT) },
                { key: 'full', header: 'ทั้งปี', numeric: true, render: (r) => <span>{_vfmt(r.full)}<span style={{ color: 'var(--text-disabled)', fontSize: 'var(--text-2xs)' }}> ({r.nM}ด.)</span></span> },
                { key: 'step', header: '% YoY', numeric: true, sortable: false, render: (r) => r.stepYoY == null ? <span style={{ color: 'var(--text-disabled)' }}>—</span> : <DeltaBadge value={r.stepYoY} size="sm" /> },
              ]} />
          </Card>

          <Card title="ตารางเปรียบเทียบรายเดือน" subtitle={`เดือน × ปี · YoY (${latest} vs ${prev || '—'})`} padding="none">
            <DataTable rows={rows} sortable={false} rowKey={(r) => r.month}
              columns={[
                { key: 'month', header: 'เดือน', render: (r) => <span style={{ fontWeight: 500 }}>{r.month}</span> },
                ...years.map((y) => ({ key: 'y' + y, header: String(y), numeric: true, render: (r) => r['y'+y] == null ? '—' : fmt.dec1(metric === 'value' ? r['y'+y]/1e6 : r['y'+y]) })),
                { key: 'yoy', header: '% YoY', numeric: true, render: (r) => <DeltaBadge value={r.yoy} size="sm" /> },
              ]} />
          </Card>
        </Grid>
      </div>
    );
  }

  // ---------- Forecast ----------
  function ForecastChart({ height = 300 }) {
    const [ref, width] = useMeasure();
    const VD = window.VDATA || {};
    const TH = VD.TH_MONTHS || ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
    const vCur = (VD.valueByYear && (VD.valueByYear['2569'] || VD.valueByYear[2569])) || [];
    // จำนวนเดือนจริง = นับเดือนต้นปีที่มียอดจริง (robust กว่าการอ่าน forecast.actualMonths ที่บางครั้งเป็น 0)
    let A = 0;
    for (let i = 0; i < 12; i++) { if (vCur[i] != null && +vCur[i] > 0) A = i + 1; }  // last month with data — a blank month in between (e.g. ต.ค. not yet entered) must not hide later months
    const F = VD.forecast || {};
    let proj = Array.isArray(F.projVal) && F.projVal.length === 12 ? F.projVal.map((v) => +v || 0) : null;
    if (!proj) {
      // คาดการณ์เอง: ฐาน run-rate เฉลี่ย 3 เดือนล่าสุด + แนวโน้มเชิงเส้น
      const act = []; for (let i = 0; i < A; i++) act.push(+vCur[i] || 0);
      const last3 = act.slice(Math.max(0, A - 3));
      const base = last3.length ? last3.reduce((s, v) => s + v, 0) / last3.length : 0;
      const slope = last3.length >= 2 ? (last3[last3.length - 1] - last3[0]) / Math.max(1, last3.length - 1) : 0;
      proj = [];
      for (let f = 0; f < 12; f++) { proj.push(f < A ? (+vCur[f] || 0) : Math.max(0, base + slope * (f - A + 1))); }
    }
    if (!A || !proj.length || proj.every((v) => !v)) {
      return <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: 'var(--text-sm)' }}>ยังไม่มีข้อมูลยอดขายเพียงพอสำหรับการคาดการณ์ — กรุณากรอกยอดขายอย่างน้อย 1 เดือน</div>;
    }
    const actual = proj.map((v, i) => i < A ? v : null);
    const projected = proj.map((v, i) => i >= A - 1 ? v : null);
    const upper = projected.map((v) => v == null ? null : +(v * 1.09).toFixed(1));
    const lower = projected.map((v) => v == null ? null : +(v * 0.91).toFixed(1));

    const p = { top: 16, right: 16, bottom: 28, left: 48 };
    const iw = Math.max(10, width - p.left - p.right);
    const ih = Math.max(10, height - p.top - p.bottom);
    const max = (Math.max(...proj, ...upper.filter((v) => v != null)) * 1.12) || 1;
    const n = proj.length;
    const x = (i) => p.left + (i / (n - 1)) * iw;
    const y = (v) => p.top + ih - (v / max) * ih;

    const actualPath = actual.map((v, i) => v == null ? null : `${actual.slice(0, i).every((u) => u == null) ? 'M' : 'L'} ${x(i)} ${y(v)}`).filter(Boolean).join(' ');
    const projPts = projected.map((v, i) => v == null ? null : `${x(i)},${y(v)}`).filter(Boolean);
    const projD = projPts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt}`).join(' ');
    const upPts = upper.map((v, i) => v == null ? null : `${x(i)},${y(v)}`).filter(Boolean);
    const loPts = lower.map((v, i) => v == null ? null : `${x(i)},${y(v)}`).filter(Boolean).reverse();
    const band = upPts.length ? `M ${[...upPts, ...loPts].join(' L ')} Z` : '';

    return (
      <div ref={ref} style={{ width: '100%' }}>
        <div style={{ display: 'flex', gap: 16, marginBottom: 10, flexWrap: 'wrap' }}>
          <Lg color="var(--viz-1)">{`ยอดจริง (${TH[0] || ''}–${TH[A-1] || ''})`}</Lg>
          <Lg color="var(--viz-3)" dash>{`คาดการณ์ (${TH[A] || ''}–${TH[11] || ''})`}</Lg>
          <Lg color="var(--viz-3)" band>ช่วงความเชื่อมั่น ±9%</Lg>
        </div>
        <svg width="100%" height={height} viewBox={`0 0 ${Math.max(width, 1)} ${height}`} style={{ display: 'block', overflow: 'visible' }}>
          {[0, 0.25, 0.5, 0.75, 1].map((g, k) => (
            <g key={k}>
              <line x1={p.left} y1={p.top + g * ih} x2={p.left + iw} y2={p.top + g * ih} stroke="var(--chart-grid)" />
              <text x={p.left - 8} y={p.top + g * ih + 4} textAnchor="end" fontSize="10" fill="var(--chart-axis)" fontFamily="var(--font-numeric)">{fmt.dec1(max * (1 - g) / 1e6)}</text>
            </g>
          ))}
          <line x1={x(A - 1)} y1={p.top} x2={x(A - 1)} y2={p.top + ih} stroke="var(--border-strong)" strokeDasharray="3 3" />
          <rect x={x(A - 1)} y={p.top} width={p.left + iw - x(A - 1)} height={ih} fill="var(--viz-3)" opacity="0.04" />
          {band && <path d={band} fill="var(--viz-3)" opacity="0.14" />}
          <path d={projD} fill="none" stroke="var(--viz-3)" strokeWidth="2" strokeDasharray="5 4" />
          <path d={actualPath} fill="none" stroke="var(--viz-1)" strokeWidth="2.5" />
          {actual.map((v, i) => v != null && <circle key={i} cx={x(i)} cy={y(v)} r="2.5" fill="var(--viz-1)" />)}
          {proj.map((v, i) => <text key={i} x={x(i)} y={height - 8} textAnchor="middle" fontSize="10" fill="var(--chart-axis)" fontFamily="var(--font-sans)">{TH[i]}</text>)}
        </svg>
      </div>
    );
  }
  function Lg({ color, dash, band, children }) {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
        {band ? <span style={{ width: 14, height: 10, background: color, opacity: 0.2, borderRadius: 2 }} />
          : <span style={{ width: 16, height: 0, borderTop: `2px ${dash ? 'dashed' : 'solid'} ${color}` }} />}
        {children}
      </span>
    );
  }

  function ForecastScreen({ filters }) {
    const D = viewFor(filters);
    const NACT = D.NACT;
    const F = D.forecast;
    const prodByVal = [...D.PRODUCTS].sort((a, b) => b.val - a.val);
    const custByKg = [...D.CUSTOMERS].sort((a, b) => b.kg - a.kg);
    return (
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
          <Badge tone="accent" variant="soft" dot>AI Forecasting</Badge>
          <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-tertiary)' }}>คาดการณ์สิ้นปี 2569 จากข้อมูลจริง ม.ค.–พ.ค. · โมเดล Time-Series (ค่าเฉลี่ย 3 เดือนล่าสุด + แนวโน้ม)</span>
        </div>

        <Grid min={160} gap={12} style={{ marginBottom: 16 }}>
          <KpiCard label="คาดการณ์มูลค่าสิ้นปี" value={Math.round(F.yearEndVal).toLocaleString('en-US')} unit="บาท" delta={(() => { const _vd = window.VDATA || {}; const _b = ((_vd.valueByYear && (_vd.valueByYear['2568'] || _vd.valueByYear[2568])) || []).reduce((s, x) => s + (+x || 0), 0); return _b ? +((F.yearEndVal / _b - 1) * 100).toFixed(1) : 0; })()} deltaSuffix=" vs 2568" accent icon={<Icon name="sparkles" size={15} />} />
          <KpiCard label="คาดการณ์ปริมาณสิ้นปี" value={Math.round(F.yearEndVolKg * 1e6).toLocaleString('en-US')} unit="Kg" delta={(() => { const _vd = window.VDATA || {}; const _b = ((_vd.volumeByYear && (_vd.volumeByYear['2568'] || _vd.volumeByYear[2568])) || []).reduce((s, x) => s + (+x || 0), 0); return _b ? +((F.yearEndVolKg * 1000 / _b - 1) * 100).toFixed(1) : 0; })()} deltaSuffix=" vs 2568" icon={<Icon name="box" size={15} />} />
          <KpiCard label="Confidence Level" value={F.confidence} unit="%" icon={<Icon name="target" size={15} />} />
          <KpiCard label="เดือนที่เหลือ" value={String(12 - NACT)} unit="เดือน" icon={<Icon name="clock" size={15} />} />
        </Grid>

        <Card title="คาดการณ์ยอดขายสิ้นปี 2569" subtitle={`มูลค่า (ลบ.) · ยอดจริง ${NACT} เดือน + คาดการณ์พร้อมช่วงความเชื่อมั่น`}
          actions={<Badge tone="positive" dot>ความเชื่อมั่น {F.confidence}%</Badge>}>
          <ForecastChart height={320} />
        </Card>

        <Grid cols={2} gap={16} style={{ marginTop: 16 }}>
          <Card title="Top 10 สินค้า คาดการณ์สิ้นปี" subtitle="มูลค่า (ลบ.)" bodyStyle={{ padding: 'var(--space-2)' }}>
            {prodByVal.slice(0, 10).map((p, i) => {
              const proj = +(p.val * (12 / NACT) * 1.02);
              return <RankBar key={p.id} rank={i + 1} label={p.name} sublabel={`คาด ${fmt.dec1(proj / 1e6)} ลบ.`}
                value={fmt.dec1(proj / 1e6) + ' ลบ.'} ratio={proj / (prodByVal[0].val * (12 / NACT) * 1.02)} color={`var(--viz-${(i % 8) + 1})`} />;
            })}
          </Card>
          <Card title="Top 10 ลูกค้า คาดการณ์สิ้นปี" subtitle="ปริมาณ (Kg)" bodyStyle={{ padding: 'var(--space-2)' }}>
            {custByKg.slice(0, 10).map((c, i) => {
              const proj = Math.round(c.kg * (12 / NACT) * (1 + c.mom / 100 * 0.2));
              return <RankBar key={c.id} rank={i + 1} label={c.name} sublabel={`คาด ${fmt.int(proj)} Kg`}
                value={fmt.int(proj) + ' Kg'} ratio={proj / (custByKg[0].kg * (12 / NACT) * 1.1)} delta={c.mom} color="var(--viz-4)" />;
            })}
          </Card>
        </Grid>
      </div>
    );
  }

  window.YearScreen = YearScreen;
  window.ForecastScreen = ForecastScreen;
})();
