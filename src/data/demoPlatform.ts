import type { AdminSnapshot, PlatformUser, ActivityLog } from '../hooks/usePlatformStore';

// Fictional read-only presentation entries, no credentials or real IP addresses.
const users: PlatformUser[] = [
  ['u-1', 'linyu', '林屿', '203.0.113.142'],
  ['u-2', 'shenmo', '沈墨观影', '192.0.2.78'],
  ['u-3', 'qingdai', '青黛追剧', '198.51.100.19'],
  ['u-4', 'wenyan', '温言', '203.0.113.53'],
  ['u-5', 'blocked-example', '异常流量演示', '192.0.2.61'],
].map(([id, username, nickname, ip], n) => ({
  id, username, nickname, ip, email:username + '@minireel.test',
  role:n % 2 === 0 ? 'vip' : 'user', status:n === 4 ? 'banned' : 'active',
  joinedAt:'2026-12-01', lastActive:n === 0 ? '刚刚' : `${n * 6} 分钟前`,
  watchedEpisodes:n === 4 ? 3 : (n + 1) * 42,
}));

const logs: ActivityLog[] = [
  {id:'l1',type:'watch',actor:'林屿',ip:'203.0.113.142',detail:'正在观看《踏月问剑》第 1 集',time:'1 分钟前'},
  {id:'l2',type:'block',actor:'安全策略',ip:'192.0.2.61',detail:'拦截演示请求',time:'4 分钟前'},
  {id:'l3',type:'watch',actor:'沈墨观影',ip:'192.0.2.78',detail:'连播完成《雾城回声》第 14 集',time:'9 分钟前'},
  {id:'l4',type:'login',actor:'青黛追剧',ip:'198.51.100.19',detail:'进入私人放映厅',time:'22 分钟前'},
  {id:'l5',type:'admin',actor:'Demo',ip:'203.0.113.142',detail:'生成 2 枚示例邀请码',time:'3 小时前'},
];

export const DEMO_PLATFORM: AdminSnapshot = {
  users, logs, metrics:null, visitorIp:'203.0.113.142',
  security:{inviteOnly:true,rateLimitEnabled:true,maxReqPerMin:120,maxConcurrentPerIp:4,whitelistOnly:false},
  inviteCodes:[
    {id:'demo-1',code:'DEMO-NOT-VALID-01',status:'unused',createdAt:'2026-12-15',expiresAt:'2027-01-15',note:'设计示例'},
    {id:'demo-2',code:'DEMO-NOT-VALID-02',status:'unused',createdAt:'2026-12-15',expiresAt:'',note:'设计示例'},
  ],
  ipRules:[
    {id:'demo-ip1',ip:'192.0.2.61',mode:'block',reason:'异常流量示例',hits:1428,createdAt:'2026-12-15',expiresAt:'',active:true},
    {id:'demo-ip2',ip:'198.51.100.22',mode:'block',reason:'访问限制示例',hits:632,createdAt:'2026-12-15',expiresAt:'',active:true},
  ],
};
