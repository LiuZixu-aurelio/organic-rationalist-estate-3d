import * as THREE from 'three';

// =========================================================================
export const ESTATE_LABELS = [
  { id: 'lbl-main', text: '主楼占地', area: '1,000㎡', pos: new THREE.Vector3(0, 23.0, -1.5), floor: 'all' },
  { id: 'lbl-pedgate', text: '人行礼仪大门', area: '260㎡', pos: new THREE.Vector3(15, 5.0, 49), floor: 'all' },
  { id: 'lbl-vehgate', text: '车行主大门广场', area: '360㎡', pos: new THREE.Vector3(-5, 5.8, 49), floor: 'all' },
  { id: 'lbl-ramp', text: '双车道入库坡道', area: '320㎡', pos: new THREE.Vector3(-24.5, 4.2, 36), floor: 'all' },
  { id: 'lbl-lawn', text: '东侧开阔阳光草坪', area: '2,400㎡', pos: new THREE.Vector3(34, 2.2, 16), floor: 'all' },
  { id: 'lbl-pool', text: '曲线无边泳池区', area: '420㎡', pos: new THREE.Vector3(31, 2.2, -4), floor: 'all' },
  { id: 'lbl-pond', text: '中式曲径园林·九曲桥', area: '3,200㎡', pos: new THREE.Vector3(12, 4.2, -28), floor: 'all' },
  { id: 'lbl-bamboo', text: '竹林幽径与听风亭', area: '860㎡', pos: new THREE.Vector3(-30, 4.4, -26), floor: 'all' },
  { id: 'lbl-stroll', text: '360°环院步道与绿篱带', area: '1,180㎡', pos: new THREE.Vector3(-44.5, 2.2, 14), floor: 'all' }
];

export const ROOM_LABELS = [
  // 1F — Every individual zone labeled with exact ㎡
  { text: '入户门厅', area: '48㎡', pos: new THREE.Vector3(0.2, 2.3, 8.2), floor: '1F' },
  { text: 'S形下沉圆形客厅', area: '78㎡', pos: new THREE.Vector3(10.0, 2.3, 3.9), floor: '1F' },
  { text: '会客书房', area: '32㎡', pos: new THREE.Vector3(16.9, 2.3, 6.8), floor: '1F' },
  { text: '阳光早餐吧', area: '30㎡', pos: new THREE.Vector3(16.2, 2.3, -3.1), floor: '1F' },
  { text: '东方禅意茶室', area: '34㎡', pos: new THREE.Vector3(16.0, 2.3, -10.5), floor: '1F' },
  { text: '正式宴会厅', area: '56㎡', pos: new THREE.Vector3(5.4, 2.3, -9.7), floor: '1F' },
  { text: '1F礼宾公卫', area: '9.6㎡', pos: new THREE.Vector3(-2.6, 2.3, 8.8), floor: '1F' },
  { text: '宠物洗护间', area: '11.4㎡', pos: new THREE.Vector3(-6.1, 2.3, 8.8), floor: '1F' },
  { text: '长辈卧室', area: '36㎡', pos: new THREE.Vector3(-13.2, 2.3, 7.2), floor: '1F' },
  { text: '长辈独卫', area: '10.8㎡', pos: new THREE.Vector3(-17.4, 2.3, 3.2), floor: '1F' },
  { text: '保姆间1', area: '14.4㎡', pos: new THREE.Vector3(-17.3, 2.3, -11.4), floor: '1F' },
  { text: '保姆间2', area: '14.4㎡', pos: new THREE.Vector3(-17.3, 2.3, -7.6), floor: '1F' },
  { text: '洗衣熨烫间', area: '13.3㎡', pos: new THREE.Vector3(-17.3, 2.3, -3.9), floor: '1F' },
  { text: '保姆公卫', area: '7.8㎡', pos: new THREE.Vector3(-12.5, 2.3, -11.8), floor: '1F' },
  { text: '快递储物间', area: '11.7㎡', pos: new THREE.Vector3(-12.5, 2.3, -4.4), floor: '1F' },
  { text: '封闭中厨', area: '22.5㎡', pos: new THREE.Vector3(-8.7, 2.3, -11.0), floor: '1F' },
  { text: '开放西厨', area: '24.5㎡', pos: new THREE.Vector3(-8.7, 2.3, -6.1), floor: '1F' },

  // 2F — Every individual zone labeled with exact ㎡
  { text: '圆形玻璃钢琴厅', area: '28㎡', pos: new THREE.Vector3(4.2, 6.8, -9.7), floor: '2F' },
  { text: '弧形绘本游乐角', area: '38㎡', pos: new THREE.Vector3(3.4, 6.8, 6.7), floor: '2F' },
  { text: '卧室1', area: '36㎡', pos: new THREE.Vector3(16.2, 6.8, 6.8), floor: '2F' },
  { text: '卧1独卫', area: '11.5㎡', pos: new THREE.Vector3(12.1, 6.8, 3.4), floor: '2F' },
  { text: '卧室2', area: '28㎡', pos: new THREE.Vector3(16.4, 6.8, -9.8), floor: '2F' },
  { text: '卧2独卫', area: '9.0㎡', pos: new THREE.Vector3(12.3, 6.8, -6.8), floor: '2F' },
  { text: '卧室3', area: '26㎡', pos: new THREE.Vector3(-16.4, 6.8, -9.8), floor: '2F' },
  { text: '卧3独卫', area: '8.4㎡', pos: new THREE.Vector3(-12.5, 6.8, -7.1), floor: '2F' },
  { text: '卧室4', area: '26㎡', pos: new THREE.Vector3(-16.4, 6.8, 6.8), floor: '2F' },
  { text: '卧4独卫', area: '8.4㎡', pos: new THREE.Vector3(-12.5, 6.8, 4.1), floor: '2F' },
  { text: '卧室5', area: '24㎡', pos: new THREE.Vector3(-16.4, 6.8, -1.8), floor: '2F' },
  { text: '卧5独卫', area: '7.5㎡', pos: new THREE.Vector3(-12.4, 6.8, 1.3), floor: '2F' },
  { text: '2F烫衣布草间', area: '16㎡', pos: new THREE.Vector3(-7.2, 6.8, -11.3), floor: '2F' },
  { text: '2F储藏室', area: '12㎡', pos: new THREE.Vector3(-8.8, 6.8, 8.8), floor: '2F' },
  { text: '2F公卫', area: '8.4㎡', pos: new THREE.Vector3(-5.3, 6.8, 8.9), floor: '2F' },

  // 3F — Every individual zone labeled with exact ㎡
  { text: '45°斜轴雕塑长廊', area: '88㎡', pos: new THREE.Vector3(10.0, 10.6, 0.2), floor: '3F' },
  { text: '悬浮声学录音舱', area: '24㎡', pos: new THREE.Vector3(-15.6, 10.6, -9.7), floor: '3F' },
  { text: '工业设计室', area: '46㎡', pos: new THREE.Vector3(-8.7, 10.6, -9.8), floor: '3F' },
  { text: '3D打样间', area: '22㎡', pos: new THREE.Vector3(-16.3, 10.6, -4.0), floor: '3F' },
  { text: '藏书阁', area: '46㎡', pos: new THREE.Vector3(2.2, 10.6, -10.3), floor: '3F' },
  { text: '禅修冥想室', area: '25㎡', pos: new THREE.Vector3(8.1, 10.6, -10.3), floor: '3F' },
  { text: '摄影暗房影棚', area: '31㎡', pos: new THREE.Vector3(16.2, 10.6, -10.7), floor: '3F' },
  { text: '沙龙董事会', area: '43㎡', pos: new THREE.Vector3(15.8, 10.6, 7.1), floor: '3F' },
  { text: '卧室6', area: '28㎡', pos: new THREE.Vector3(-16.4, 10.6, 7.0), floor: '3F' },
  { text: '卧6独卫', area: '9.0㎡', pos: new THREE.Vector3(-12.5, 10.6, 3.6), floor: '3F' },
  { text: '雪茄威士忌吧', area: '34㎡', pos: new THREE.Vector3(-7.9, 10.6, 7.5), floor: '3F' },
  { text: '3F礼宾公卫', area: '9.0㎡', pos: new THREE.Vector3(-3.3, 10.6, 8.8), floor: '3F' },

  // 4F — Every individual zone labeled with exact ㎡
  { text: '东空中竹石微院', area: '31㎡', pos: new THREE.Vector3(9.0, 14.4, -1.5), floor: '4F' },
  { text: '西空中竹石微院', area: '27㎡', pos: new THREE.Vector3(-8.6, 14.4, -2.5), floor: '4F' },
  { text: '瑜伽馆', area: '42㎡', pos: new THREE.Vector3(16.0, 14.4, -10.0), floor: '4F' },
  { text: '普拉提/理疗汗蒸', area: '32㎡', pos: new THREE.Vector3(16.0, 14.4, -4.2), floor: '4F' },
  { text: '高空会客红酒吧', area: '59㎡', pos: new THREE.Vector3(16.0, 14.4, 5.7), floor: '4F' },
  { text: '花艺陶艺工坊', area: '30㎡', pos: new THREE.Vector3(1.2, 14.4, -10.8), floor: '4F' },
  { text: '棋牌麻将室', area: '28㎡', pos: new THREE.Vector3(0.9, 14.4, 7.7), floor: '4F' },
  { text: '电竞影音室', area: '26㎡', pos: new THREE.Vector3(6.1, 14.4, 7.7), floor: '4F' },
  { text: '玻璃阳光花房', area: '31㎡', pos: new THREE.Vector3(-16.2, 14.4, -3.7), floor: '4F' },
  { text: '卧室7', area: '28㎡', pos: new THREE.Vector3(-16.4, 14.4, 7.0), floor: '4F' },
  { text: '卧7独卫', area: '9.0㎡', pos: new THREE.Vector3(-12.9, 14.4, 3.8), floor: '4F' },
  { text: '4F值班保姆间', area: '14.4㎡', pos: new THREE.Vector3(-17.3, 14.4, -11.4), floor: '4F' },
  { text: '保姆独卫', area: '5.8㎡', pos: new THREE.Vector3(-14.2, 14.4, -12.1), floor: '4F' },
  { text: '4F公卫', area: '8.4㎡', pos: new THREE.Vector3(-9.9, 14.4, 8.9), floor: '4F' },

  // 5F — Every individual zone labeled with exact ㎡
  { text: '同心弧全景主卧', area: '62㎡', pos: new THREE.Vector3(11.8, 18.2, 0.3), floor: '5F' },
  { text: '椭圆云端主卫SPA', area: '42㎡', pos: new THREE.Vector3(11.2, 18.2, -7.5), floor: '5F' },
  { text: '男衣帽间', area: '26㎡', pos: new THREE.Vector3(-2.1, 18.2, -8.5), floor: '5F' },
  { text: '女衣帽间', area: '31㎡', pos: new THREE.Vector3(3.4, 18.2, -8.5), floor: '5F' },
  { text: '男主人书房', area: '38㎡', pos: new THREE.Vector3(-15.2, 18.2, 4.7), floor: '5F' },
  { text: '女主人画室', area: '36㎡', pos: new THREE.Vector3(-9.7, 18.2, 4.7), floor: '5F' },
  { text: '私密起居厅', area: '52㎡', pos: new THREE.Vector3(0.0, 18.2, 5.2), floor: '5F' },
  { text: '5F管家保姆间', area: '14.4㎡', pos: new THREE.Vector3(-16.1, 18.2, -9.2), floor: '5F' },
  { text: '管家独卫', area: '5.8㎡', pos: new THREE.Vector3(-13.0, 18.2, -9.9), floor: '5F' },
  { text: '珠宝保险密室', area: '16㎡', pos: new THREE.Vector3(-8.8, 18.2, -9.1), floor: '5F' },
  { text: '270°空中露台', area: '320㎡', pos: new THREE.Vector3(17.8, 18.2, 8.2), floor: '5F' },

  // B1 — Every zone with exact ㎡
  { text: '北区16位超充矩阵', area: '640㎡', pos: new THREE.Vector3(4, -1.2, -39), floor: 'B1' },
  { text: '中央岛14位泊车区', area: '520㎡', pos: new THREE.Vector3(2, -1.4, -19), floor: 'B1' },
  { text: '东区14位泊车矩阵', area: '680㎡', pos: new THREE.Vector3(39, -1.6, 0), floor: 'B1' },
  { text: '南区12位泊车矩阵', area: '560㎡', pos: new THREE.Vector3(12, -1.6, 39), floor: 'B1' },
  { text: '西区12位泊车矩阵', area: '560㎡', pos: new THREE.Vector3(-39, -1.6, 22), floor: 'B1' },
  { text: '3车位环形旋转展厅', area: '113㎡', pos: new THREE.Vector3(-14, -1.6, 5), floor: 'B1' },
  { text: 'VIP地下落客大堂', area: '320㎡', pos: new THREE.Vector3(2, -1.6, 2), floor: 'B1' },
  { text: '司机/安保宿舍(4间)', area: '各15.2㎡', pos: new THREE.Vector3(-40.5, -1.6, -28), floor: 'B1' },
  { text: '员工公卫', area: '18㎡', pos: new THREE.Vector3(-40.5, -1.6, -14.8), floor: 'B1' },
  { text: '安防中控室', area: '38㎡', pos: new THREE.Vector3(-32.2, -1.6, -32.0), floor: 'B1' },

  // B2 — Every zone with exact ㎡
  { text: '50m恒温泳池馆', area: '1,976㎡', pos: new THREE.Vector3(31, -6.0, 0), floor: 'B2' },
  { text: '篮球/羽毛球馆', area: '1,196㎡', pos: new THREE.Vector3(-31, -6.0, -10), floor: 'B2' },
  { text: '高尔夫/壁球馆', area: '520㎡', pos: new THREE.Vector3(-31, -6.0, 24), floor: 'B2' },
  { text: '24座杜比影院', area: '480㎡', pos: new THREE.Vector3(-6, -6.0, 26), floor: 'B2' },
  { text: 'KTV Livehouse', area: '288㎡', pos: new THREE.Vector3(10, -6.0, 26), floor: 'B2' },
  { text: '恒温酒窖&艺术博物馆', area: '896㎡', pos: new THREE.Vector3(0, -6.0, -26), floor: 'B2' },

  // Roof — Every zone with exact ㎡
  { text: '中庭椭圆采光穹顶', area: '65㎡', pos: new THREE.Vector3(0, 21.2, -1.5), floor: 'roof' },
  { text: '有机曲面观星廊架', area: '180㎡', pos: new THREE.Vector3(11, 23.0, -3.5), floor: 'roof' },
  { text: '屋顶光伏与空中花园', area: '755㎡', pos: new THREE.Vector3(-10, 21.2, 2.0), floor: 'roof' }
];

