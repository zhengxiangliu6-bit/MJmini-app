// pages/testtest/testtest.ts
const app = getApp<IAppOption>()

Page({
  data: {
    // 【核心】配置菜单列表，方便后续新增
    statusBarHeight: 20, // 默认值，防报错
    menuList: [
      {
        id: 'bp',
        title: '血压监测',
        subtitle: 'Blood Pressure',
        desc: '支持收缩压/舒张压/脉搏记录',
        iconText: '压', 
        targetPage: '/pages/record_blood_pressure/record_blood_pressure' // 直接指向独立页面
      },
      {
        id: 'bg',
        title: '血糖监测',
        subtitle: 'Blood Sugar',
        desc: '支持空腹、餐后多时段趋势记录',
        iconText: '糖',
        targetPage: '/pages/record_blood_sugar/record_blood_sugar' // 直接指向独立页面
      }
    ]
  },
  onLoad() {
    // 获取全局状态栏高度
    if (app.globalData && app.globalData.statusBarHeight) {
      this.setData({ statusBarHeight: app.globalData.statusBarHeight });
    }
  },
  onShow() {
    // 1. 如果页面里还有其他的逻辑，请保留
    
    // 2. 【核心修复代码】手动设置 TabBar 的选中态
    //if (typeof this.getTabBar === 'function' && this.getTabBar()) {
    //  this.getTabBar().setData({
    //    selected: 1  // 这里的数字 '1' 对应 custom-tab-bar list 数组中的第二个元素
    //  });
    //}
  },

  // 点击跳转
  handleItemClick(e: any) {
    const url = e.currentTarget.dataset.url;
    if (url) {
      wx.navigateTo({ url: url });
    } else {
      wx.showToast({ title: '功能开发中', icon: 'none' });
    }
  }
})