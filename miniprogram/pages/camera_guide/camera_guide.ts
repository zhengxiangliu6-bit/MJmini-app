// pages/camera_guide/camera_guide.ts
const app = getApp<IAppOption>()

Page({
  data: {
    // 从全局数据中获取状态栏高度
    statusBarHeight: app.globalData.statusBarHeight,
  },

  onLoad() {
    
  },

  goBack() {
    wx.navigateBack();
  },
  
  /**
   * 跳转到最终的相机拍照页
   */
  goToCameraPage() {
    // 设置流程标志为 'camera'
    wx.setStorageSync('currentFlow', 'camera');
    wx.navigateTo({
      url: `/pages/member_select/member_select`
      //url: `/pages/personal-info/personal-info`
    });
  }
})