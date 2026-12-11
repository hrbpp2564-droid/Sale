/* Screens: Executive Overview + Sales Overview → window.{OverviewScreen, SalesScreen}
   Data: BWP real sales ม.ค.–พ.ค. 2569 (เทียบ 2568). Value=บาท, Volume=พัน Kg. */
(function () {
  const NS = window.VantageSalesIntelligenceDesignSystem_a75d0a;
  const { Card, KpiCard, DeltaBadge, RankBar, InsightCard, LineChart, DonutChart, Sparkline, SegmentedControl, Badge } = NS;
  const Icon = window.Icon;
  const { fmt } = window.VUtil;
  const { DrillHint, Grid } = window;
  const D = window.VDATA;
  const NACT = D.NACT;

  // Derive a filtered VDATA-shaped view from the top filter bar selections, so screens
  // change with the year/month/customer/product filters. Same shape as VDATA so screen
  // bodies just shadow `D`/`NACT` with the view.
  function viewFor(f) {
    const D = window.VDATA;
    f = f || {};
    const rnd = (x, d) => { const p = Math.pow(10, d); return Math.round(x * p) / p; };
    const sum = (a) => a.reduce((s, x) => s + (x || 0), 0);
    const curY = String(f.year || '2569');
    const cmpY = curY === '2569' ? '2568' : '2568';
    let vCur = D.valueByYear[curY] || D.valueByYear['2569'] || [];
    let kCur = D.volumeByYear[curY] || D.volumeByYear['2569'] || [];
    let vCmp = D.valueByYear[cmpY] || [];
    let kCmp = D.volumeByYear[cmpY] || [];
    // product filter: narrow the headline value/volume series to a single product
    const prodId = f.product;
    if (prodId && prodId !== 'all') {
      const P = (D.PRODUCTS || []).find((p) => p.id === prodId);
      if (P) {
        vCur = (P.monthly || []).map((v) => (v == null ? null : v));
        kCur = (P.monthly || []).map((v, i) => {
          const pr = (P.priceMonthly || [])[i];
          return v == null ? null : (pr ? rnd(v / pr / 1000, 1) : 0);  // บาท / (฿/Kg) / 1000 → พัน Kg
        });
        vCmp = []; kCmp = [];
      }
    }
    let n = 0; for (let i = 0; i < 12; i++) { if (vCur[i] != null && +vCur[i] > 0) n = i + 1; }  // last month with data — a blank month in between (e.g. ต.ค. not yet entered) must not hide later months
    const _isAllM = f.month == null || f.month === 'all' || f.month === '';
    const _selIdx = _isAllM ? [] : String(f.month).split(',').map(Number).filter((i) => !isNaN(i) && i >= 0 && i < 12).sort((a, b) => a - b);
    const single = _selIdx.length === 1;
    const mi = single ? _selIdx[0] : -1;
    const idxs = _isAllM ? Array.from({ length: n }, (_, i) => i) : _selIdx;
    const pick = (arr) => idxs.map((i) => arr[i]);
    const sumVal = sum(pick(vCur)), sumVol = sum(pick(kCur));
    const sumValC = sum(pick(vCmp)), sumVolC = sum(pick(kCmp));
    const price = sumVol ? sumVal / (sumVol * 1000) : 0;  // บาท / (พัน Kg * 1000) → ฿/Kg
    const priceC = sumVolC ? sumValC / (sumVolC * 1000) : 0;
    const momVal = single ? (mi >= 1 && vCur[mi - 1] ? rnd((vCur[mi] - vCur[mi - 1]) / vCur[mi - 1] * 100, 1) : 0) : D.totals.momVal;
    const momVol = single ? (mi >= 1 && kCur[mi - 1] ? rnd((kCur[mi] - kCur[mi - 1]) / kCur[mi - 1] * 100, 1) : 0) : D.totals.momKg;
    const yoy = (a, b) => b ? rnd((a - b) / b * 100, 1) : 0;
    const pg = f.productGroup, cg = f.customerGroup;
    let prods = D.PRODUCTS;
    if (pg && pg !== 'all') prods = prods.filter((p) => p.group === pg);
    if (prodId && prodId !== 'all') prods = prods.filter((p) => p.id === prodId);
    if (!_isAllM) prods = prods.map((p) => Object.assign({}, p, { val: rnd(sum(idxs.map((i) => p.monthly[i] || 0)), 1) }));
    const totP = sum(prods.map((p) => p.val));
    prods = prods.map((p) => Object.assign({}, p, { share: totP ? rnd(p.val / totP * 100, 1) : 0 }));
    let custs = D.CUSTOMERS;
    if (cg && cg !== 'all') custs = custs.filter((c) => c.id === cg);
    if (!_isAllM) custs = custs.map((c) => Object.assign({}, c, { kg: sum(idxs.map((i) => c.monthly[i] || 0)) }));
    const totC = sum(custs.map((c) => c.kg));
    if (!_isAllM) custs = custs.map((c) => Object.assign({}, c, { share: totC ? rnd(c.kg / totC * 100, 1) : 0 }));
    const patch = {
      value: { value: sumVal.toFixed(1), delta: momVal, yoy: yoy(sumVal, sumValC) },
      volume: { value: (sumVol / 1000).toFixed(2), delta: momVol, yoy: yoy(sumVol, sumVolC) },
      price: { value: price.toFixed(1), yoy: yoy(price, priceC) },
      customers: { value: String(allC.length) },
      products: { value: String(prods.filter(p => p.val > 0 || p.kg > 0).length) },
    };
    const KPIS = D.KPIS.map((k) => Object.assign({}, k, patch[k.id] || {}));
    const labels = idxs.map((i) => D.TH_MONTHS[i]);
    const priceArr = idxs.map((i) => kCur[i] ? rnd(vCur[i] / (kCur[i] * 1000), 1) : 0);  // บาท / (พัน Kg * 1000) → ฿/Kg
    return Object.assign({}, D, {
      NACT: idxs.length,
      MONTHS_ACT: labels,
      valueByYear: Object.assign({}, D.valueByYear, { 2569: pick(vCur), 2568: pick(vCmp) }),
      volumeByYear: Object.assign({}, D.volumeByYear, { 2569: pick(kCur), 2568: pick(kCmp) }),
      price69: priceArr,
      KPIS: KPIS,
      PRODUCTS: prods,
      CUSTOMERS: custs,
      totals: Object.assign({}, D.totals, { value: Math.round(sumVal), volume: Math.round(sumVol * 1e3), avgPrice: rnd(price, 1), yoyVal: yoy(sumVal, sumValC), yoyKg: yoy(sumVol, sumVolC), momVal: momVal, momKg: momVol }),
    });
  }

  const KPI_DRILL = { volume: 'sales', value: 'sales', price: 'price', customers: 'customer', products: 'product', orders: 'sales' };
  const prodGrowth = (p) => p.monthly[NACT - 2] ? +((p.monthly[NACT - 1] / p.monthly[NACT - 2] - 1) * 100).toFixed(1) : 0;
  const groupColors = { 'ฟิล์มใส': 'var(--viz-1)', 'พิมพ์สี': 'var(--viz-3)', 'PCR (รีไซเคิล)': 'var(--viz-2)', 'สูตรพิเศษ': 'var(--viz-4)' };

  function KpiRow({ onDrill, filters }) {
    const D = viewFor(filters);
    return (
      <Grid min={150} gap={12} style={{ marginBottom: 18 }}>
        {D.KPIS.map((k) => (
          <KpiCard key={k.id} label={k.label} value={k.value} unit={k.unit}
            delta={k.delta} deltaSuffix=" MoM" secondary={k.yoy ? { label: 'YoY', value: k.yoy } : null}
            accent={k.accent} spark={<Sparkline data={k.spark} color={k.color} width={70} height={26} />}
            icon={<Icon name={k.id==='value'?'dollar-sign':k.id==='volume'?'box':k.id==='price'?'tag':k.id==='customers'?'users':k.id==='products'?'package':'file-text'} size={15} />}
            onClick={() => onDrill(KPI_DRILL[k.id])} />
        ))}
      </Grid>
    );
  }

  function OverviewScreen({ onDrill, filters }) {
    const D = viewFor(filters);
    const NACT = D.NACT;
    const labels = D.MONTHS_ACT;
    const val69 = D.valueByYear[2569].slice(0, NACT);
    const val68 = D.valueByYear[2568].slice(0, NACT);
    const vol69 = D.volumeByYear[2569].slice(0, NACT);
    const prodByVal = [...D.PRODUCTS].sort((a, b) => b.val - a.val);
    const custByKg = [...D.CUSTOMERS].sort((a, b) => b.kg - a.kg);
    const _gc = D.CUSTOMERS.length > 0 ? D.CUSTOMERS.slice().sort((a, b) => b.mom - a.mom)[0] : null;
    const INSIGHTS = NACT === 0 ? [] : [
      {tone: D.totals.momVal >= 0 ? 'positive' : 'negative', icon: D.totals.momVal >= 0 ? 'trending-up' : 'trending-down', title: 'มูลค่าขายเดือนล่าสุด เทียบเดือนก่อน', metric: fmt.pct(D.totals.momVal), detail: `ราคาเฉลี่ย ${D.price69[NACT-1]||'-'} ฿/Kg (จาก ${D.price69[0]||'-'} ฿/Kg เมื่อ ม.ค.)`, time: 'ล่าสุด'},
      {tone: 'warning', icon: 'alert-triangle', title: 'พึ่งพาลูกค้ารายใหญ่สูงมาก', metric: D.totals.top3 + '%', detail: `Top 3 ลูกค้า (${D.CUSTOMERS.slice(0,3).map(c=>c.name.split(' ')[0]).join(', ')}) สร้างยอด ${D.totals.top3}% ของปริมาณ`, time: 'เฝ้าระวัง'},
      {tone: 'positive', icon: 'arrow-up', title: _gc ? `ลูกค้าโตเด่น: ${_gc.name.split(' ')[0]}` : 'ลูกค้าโตเด่น', metric: _gc ? fmt.pct(_gc.mom) : '-', detail: 'ปริมาณสั่งซื้อเดือนล่าสุดเพิ่มขึ้นเด่นชัด', time: 'เดือนนี้'},
      {tone: 'info', icon: 'activity', title: 'ราคาขายเฉลี่ยปรับขึ้นต่อเนื่อง', metric: D.price69[0] ? fmt.pct((D.price69[NACT-1]/D.price69[0]-1)*100) : '-', detail: `เฉลี่ย ${NACT} เดือน ${D.totals.avgPrice} ฿/Kg`, time: `${NACT} เดือน`},
    ];

    return (
      <div>
        <KpiRow onDrill={onDrill} filters={filters} />

        <Grid cols={3} gap={16} style={{ marginBottom: 16 }}>
          <div style={{ gridColumn: 'span 2' }}>
            <Card title="ยอดขายรวมต่อเดือน" subtitle={`มูลค่า (ลบ.) เทียบปริมาณ (พัน Kg) · ${D.MONTHS_ACT[0]}–${D.MONTHS_ACT[NACT-1]} 2569`}
              actions={<button onClick={() => onDrill('sales')} style={{ display:'inline-flex',alignItems:'center',gap:4,background:'none',border:'1px solid var(--border-default)',borderRadius:'var(--radius-md)',color:'var(--text-secondary)',padding:'5px 10px',fontSize:'var(--text-xs)',fontFamily:'var(--font-sans)',cursor:'pointer'}}>ดูเต็ม <Icon name="chevron-right" size={13} /></button>}>
              <LineChart height={250} labels={labels} yFormat={(v) => fmt.dec1(v/1e6)}
                series={[
                  { name: 'มูลค่า 2569 (ลบ.)', data: val69, color: 'var(--viz-1)', type: 'bar' },
                  { name: 'ปริมาณ 2569 (พัน Kg)', data: vol69, color: 'var(--viz-2)', type: 'line', axis: 'right' },
                  { name: 'มูลค่า 2568 (ลบ.)', data: val68, color: 'var(--slate-400)', type: 'line' },
                ]} />
            </Card>
          </div>

          <Card title="AI Insight Engine" subtitle="สรุปอัตโนมัติจากข้อมูลจริง"
            actions={<Badge tone="accent" variant="soft" dot>Live</Badge>} bodyStyle={{ padding: 'var(--space-3)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {INSIGHTS.map((it, i) => (
                <InsightCard key={i} tone={it.tone} icon={<Icon name={it.icon} size={15} />}
                  title={it.title} metric={it.metric} detail={it.detail} time={it.time} onClick={() => {}} />
              ))}
            </div>
          </Card>
        </Grid>

        <Grid cols={3} gap={16}>
          <Card title="Top สินค้า" subtitle="ตามมูลค่าขาย (ลบ.)" actions={<DrillHint />} bodyStyle={{ padding: 'var(--space-2)' }}>
            {prodByVal.slice(0, 5).map((p, i) => (
              <RankBar key={p.id} rank={i + 1} label={p.name} sublabel={p.group}
                value={fmt.dec1(p.val / 1e6) + ' ลบ.'} ratio={p.val / prodByVal[0].val} share={p.share + '%'} delta={prodGrowth(p)}
                color="var(--viz-1)" onClick={() => onDrill('product')} />
            ))}
          </Card>

          <Card title="Top ลูกค้า" subtitle="ตามปริมาณขาย (Kg)" actions={<DrillHint />} bodyStyle={{ padding: 'var(--space-2)' }}>
            {custByKg.slice(0, 5).map((c, i) => (
              <RankBar key={c.id} rank={i + 1} label={c.name} sublabel={fmt.int(c.kg) + ' Kg'}
                value={c.share + '%'} ratio={c.kg / custByKg[0].kg} delta={c.mom}
                color="var(--viz-4)" onClick={() => onDrill('customer')} />
            ))}
          </Card>

          <Card title="Product Mix" subtitle="สัดส่วนมูลค่าตามกลุ่มสินค้า" actions={<button onClick={() => onDrill('mix')} style={{background:'none',border:'none',color:'var(--text-tertiary)',cursor:'pointer'}}><Icon name="external-link" size={14} /></button>}>
            <DonutChart size={140} thickness={20} centerValue={fmt.int(D.totals.value)} centerLabel="รวม (บาท)" showLegend
              data={groupAgg(D.PRODUCTS).map((g) => ({ label: g.group, value: g.val, color: groupColors[g.group] || 'var(--slate-500)' }))} />
          </Card>
        </Grid>
      </div>
    );
  }

  function groupAgg(prods) {
    prods = prods || D.PRODUCTS;
    const map = {};
    prods.forEach((p) => { map[p.group] = (map[p.group] || 0) + p.val; });
    return Object.entries(map).map(([group, val]) => ({ group, val })).sort((a, b) => b.val - a.val);
  }

  function SalesScreen({ filters }) {
    const D = viewFor(filters);
    const NACT = D.NACT;
    const [gran, setGran] = React.useState('month');
    const [type, setType] = React.useState('combo');
    const labels = gran === 'year' ? D.YEARS.map(String) : D.MONTHS_ACT;

    // tooltip: แสดงค่าจริงเต็มจำนวน — มูลค่าเป็นบาท, ปริมาณเป็น Kg เต็ม (data เก็บเป็น พัน Kg → ×1000)
    const tipBaht = (v) => v == null ? '–' : Math.round(v).toLocaleString('en-US') + ' บาท';
    const tipKg = (v) => v == null ? '–' : Math.round(v * 1000).toLocaleString('en-US') + ' Kg';
    let series;
    if (gran === 'year') {
      // แต่ละปีแสดงยอดรวมเต็มที่มี (ปีสมบูรณ์ = 12 เดือน, ปีปัจจุบัน = เดือนจริงที่มี)
      const FULL = window.VDATA || {};
      const v = D.YEARS.map((y) => {
        const arr = (FULL.valueByYear && (FULL.valueByYear[y] || FULL.valueByYear[+y])) || [];
        return D.sum(arr.filter((x) => x != null));
      });
      const kg = D.YEARS.map((y) => {
        const arr = (FULL.volumeByYear && (FULL.volumeByYear[y] || FULL.volumeByYear[+y])) || [];
        return D.sum(arr.filter((x) => x != null));
      });
      series = [
        { name: `มูลค่ารวมรายปี (บาท)`, data: v, color: 'var(--viz-1)', type: 'bar', tipFormat: tipBaht },
        { name: 'ปริมาณรวมรายปี (Kg)', data: kg, color: 'var(--viz-2)', type: 'line', axis: 'right', tipFormat: tipKg },
      ];
    } else if (type === 'combo') {
      series = [
        { name: 'มูลค่า (ลบ.)', data: D.valueByYear[2569].slice(0, NACT), color: 'var(--viz-1)', type: 'bar', tipFormat: tipBaht },
        { name: 'ปริมาณ (พัน Kg)', data: D.volumeByYear[2569].slice(0, NACT), color: 'var(--viz-2)', type: 'line', axis: 'right', tipFormat: tipKg },
      ];
    } else {
      series = D.YEARS.map((y, i) => ({
        name: 'มูลค่า ' + y + ' (ลบ.)', data: D.valueByYear[y].slice(0, NACT),
        color: i === D.YEARS.length - 1 ? 'var(--viz-1)' : 'var(--slate-400)',
        type: type === 'area' && i === D.YEARS.length - 1 ? 'area' : 'line',
        tipFormat: tipBaht,
      }));
    }

    return (
      <div>
        <Grid min={160} gap={12} style={{ marginBottom: 16 }}>
          <KpiCard label={`มูลค่าขาย ${NACT} เดือน`} value={fmt.dec1(D.totals.value / 1e6)} unit="ลบ." delta={D.totals.yoyVal} deltaSuffix=" YoY" accent />
          <KpiCard label={`ปริมาณขาย ${NACT} เดือน`} value={fmt.kgM(D.totals.volume)} unit="" delta={D.totals.yoyKg} deltaSuffix=" YoY" />
          <KpiCard label="เฉลี่ย/เดือน" value={fmt.dec1(D.totals.value / 1e6 / NACT)} unit="ลบ." delta={D.totals.momVal} />
          {(() => { const vals = D.valueByYear[2569].slice(0, NACT); const peakV = Math.max(...vals); const peakM = D.MONTHS_ACT[vals.indexOf(peakV)] || '—'; return <KpiCard label="เดือนสูงสุด" value={peakM} unit={fmt.dec1(peakV / 1e6) + ' ลบ.'} delta={D.totals.momVal} />; })()}
        </Grid>

        <Card title="ยอดขายรวม — เปรียบเทียบ 2568 vs 2569" subtitle={gran === 'year' ? `รายปี · แต่ละปีแสดงยอดรวมเต็มที่มี (ปี ${D.YEARS[D.YEARS.length-1]} = ${NACT} เดือน)` : `${D.MONTHS_ACT[0]}–${D.MONTHS_ACT[NACT-1]} (${NACT} เดือนที่มีข้อมูลจริง)`}
          actions={
            <div style={{ display: 'flex', gap: 8 }}>
              <SegmentedControl size="sm" value={type} onChange={setType} options={[{value:'multi',label:'Multi-Line'},{value:'combo',label:'Combo'},{value:'area',label:'Area'}]} />
              <SegmentedControl size="sm" value={gran} onChange={setGran} options={[{value:'month',label:'รายเดือน'},{value:'year',label:'รายปี'}]} />
            </div>
          }>
          <LineChart height={340} labels={labels} yFormat={(v) => fmt.dec1(v/1e6)} showDots={gran !== 'month'} series={series} />
        </Card>

        <Card title="ตารางยอดขายรายเดือน" subtitle="มูลค่า · ปริมาณ · ราคาเฉลี่ย" style={{ marginTop: 16 }} padding="none">
          <MonthTable D={D} />
        </Card>
      </div>
    );
  }

  function MonthTable({ D }) {
    const { DataTable } = NS;
    // แสดงครบ 12 เดือนจากข้อมูลเต็ม (เดือนที่ยังไม่มียอดปีปัจจุบันจะเป็น —)
    const FULL = window.VDATA || {};
    const TH = FULL.TH_MONTHS || D.TH_MONTHS || [];
    const curArr = (FULL.valueByYear && FULL.valueByYear[2569]) || [];
    const cmpArr = (FULL.valueByYear && FULL.valueByYear[2568]) || [];
    const kgArr = (FULL.volumeByYear && FULL.volumeByYear[2569]) || [];
    const rows = TH.map((m, i) => {
      const v69 = curArr[i], v68 = cmpArr[i], kg = kgArr[i];
      const price = (v69 != null && kg != null && +kg > 0) ? v69 / (kg * 1000) : null;
      const yoy = (v69 != null && v68) ? +((v69 / v68 - 1) * 100).toFixed(1) : null;
      return { month: m, v69, v68, kg69: kg, price, yoy };
    });
    return (
      <DataTable rows={rows} sortable={false} rowKey={(r) => r.month}
        columns={[
          { key: 'month', header: 'เดือน', render: (r) => <span style={{ fontWeight: 500 }}>{r.month}</span> },
          { key: 'v68', header: 'มูลค่า 2568 (บาท)', numeric: true, render: (r) => r.v68 != null ? Math.round(r.v68).toLocaleString('en-US') : '—' },
          { key: 'v69', header: 'มูลค่า 2569 (บาท)', numeric: true, render: (r) => r.v69 != null ? Math.round(r.v69).toLocaleString('en-US') : '—' },
          { key: 'kg69', header: 'ปริมาณ (Kg)', numeric: true, render: (r) => r.kg69 != null ? fmt.int(r.kg69 * 1000) : '—' },
          { key: 'price', header: 'ราคาเฉลี่ย (฿/Kg)', numeric: true, render: (r) => r.price != null ? fmt.dec1(r.price) : '—' },
          { key: 'yoy', header: '% YoY', numeric: true, render: (r) => r.yoy != null ? <DeltaBadge value={r.yoy} size="sm" /> : <span style={{ color: 'var(--text-tertiary)' }}>—</span> },
        ]} />
    );
  }

  window.viewFor = viewFor;
  window.OverviewScreen = OverviewScreen;
  window.SalesScreen = SalesScreen;
})();
