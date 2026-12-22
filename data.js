// 壹出好戏剧团 · 场地元数据与初始预约数据（来自 Excel《预约场地》）
window.VENUES = [
  { id: "zhenguang", name: "真光路1433弄 1 号", shortName: "真光路", color: "#2563eb", bg: "#eff6ff", manager: "真光路场地老师", hours: "周一至周日 10:00～20:00", note: "无免费停车，可停对面商场（10元/小时）" },
  { id: "mengxiang", name: "望达路 18 号 梦想驿站", shortName: "梦想驿站", color: "#7c3aed", bg: "#f5f3ff", manager: "梦想驿站场地老师", hours: "周一至周日 10:00～21:00", note: "需按标准格式提交预约信息" },
  { id: "jingwan", name: "西藏南路1699弄14号 璟湾社区", shortName: "璟湾社区", color: "#059669", bg: "#ecfdf5", manager: "璟湾社区场地老师", hours: "周一至周日 10:00～20:30", note: "晚间排练需在 20:30 前结束" },
  { id: "baotun", name: "保屯路38号", shortName: "保屯路", color: "#ea580c", bg: "#fff7ed", manager: "保屯路场地老师", hours: "周日 13:00～19:00", note: "无免费停车，可停对面小区（10元/小时）" },
  { id: "zhangyang", name: "张杨北路 1138 号", shortName: "张杨北路", color: "#db2777", bg: "#fdf2f8", manager: "张杨北路场地老师", hours: "周一至周日 10:00～21:00", needPlate: true, note: "含教室705 / 教室602等空间" }
];

window.DEFAULT_SYNC_CONFIG = {
  provider: "local",
  endpoint: "",
  apiKey: ""
};

window.INITIAL_RULES = `<div>1. <b>预约截止时间</b>：请各位组长 / 项目经理在 <mark style="background:#fef08a;color:#92400e;padding:1px 6px;border-radius:4px;font-weight:700;">每周六 22:00 前</mark> 填写好下周的预约信息。</div><div>2. <b>场地老师确认</b>：请各位老师辛苦在 <mark style="background:#fef08a;color:#92400e;padding:1px 6px;border-radius:4px;font-weight:700;">每周二 22:00 前</mark> 查看排期，在操作列点击 <b style="color:#16a34a;">✓</b> 确认可预约，或点击 <b style="color:#dc2626;">✕</b> 标记为有冲突。</div><div>3. <b>冲突处理原则</b>：如发现 <span style="color:#b45309;font-weight:700;">时间冲突（标黄行）</span>，请及时联系相关剧组协调更换时间或场地，谢谢！</div>`;

window.INITIAL_BOOKINGS = [
  {
    id: "bk_001",
    venue: "真光路1433弄 1 号",
    date: "2026-12-19",
    start: "13:00",
    end: "19:00",
    team: "壹出好戏剧团",
    people: 10,
    topic: "《无人生还》排练",
    contact: "思子",
    phone: "18818262445",
    status: "confirmed",
    note: ""
  },
  {
    id: "bk_002",
    venue: "真光路1433弄 1 号",
    date: "2026-12-26",
    start: "10:00",
    end: "20:00",
    team: "壹出好戏剧团",
    people: 10,
    topic: "《无人生还》排练",
    contact: "思子",
    phone: "18818262445",
    status: "confirmed",
    note: ""
  },
  {
    id: "bk_003",
    venue: "真光路1433弄 1 号",
    date: "2026-12-27",
    start: "10:00",
    end: "20:00",
    team: "壹出好戏剧团",
    people: 10,
    topic: "《无人生还》排练、第二场演读会",
    contact: "思子",
    phone: "18818262445",
    status: "confirmed",
    note: ""
  },
  {
    id: "bk_004",
    venue: "望达路 18 号 梦想驿站",
    date: "2026-12-18",
    start: "18:30",
    end: "20:30",
    team: "壹出好戏剧团",
    people: 4,
    topic: "《性格银行》排练",
    contact: "财富密码",
    phone: "16621020599",
    status: "pending",
    note: ""
  },
  {
    id: "bk_005",
    venue: "西藏南路1699弄14号 璟湾社区",
    date: "2026-12-25",
    start: "19:00",
    end: "21:00",
    team: "壹出好戏剧团",
    people: 8,
    topic: "《爱情导师来了》剧组排练",
    contact: "harper",
    phone: "15053450386",
    status: "pending",
    note: ""
  },
  {
    id: "bk_006",
    venue: "西藏南路1699弄14号 璟湾社区",
    date: "2026-12-25",
    start: "18:00",
    end: "19:00",
    team: "壹出好戏剧团",
    people: 5,
    topic: "《性格银行》排练",
    contact: "财富",
    phone: "16621020599",
    status: "pending",
    note: ""
  }
];
