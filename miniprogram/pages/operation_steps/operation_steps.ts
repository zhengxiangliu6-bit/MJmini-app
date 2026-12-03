// pages/operation_steps/operation_steps.ts
const app = getApp<IAppOption>()

Page({
  data: {
    // 从全局数据中获取状态栏高度
    statusBarHeight: app.globalData.statusBarHeight,

    // 【核心】在这里定义您的步骤图片列表
    // 未来您只需要修改这个数组，就能轻松管理所有步骤
    stepImages: [
      { src: '/assets/images/step_placeholder_1.png' },
      { src: '/assets/images/step_placeholder_2.png' },
      { src: '/assets/images/step_placeholder_3.png' }
    ]
  },

  onLoad() {
  },

  // --- 导航函数 (保持不变) ---
  goBack() {
    wx.navigateBack();
  },
  goToVideo() {
    wx.showToast({ title: '功能开发中', icon: 'none' });
  },
  goToCameraPage() {
    // 设置流程标志为 'camera'
    wx.setStorageSync('currentFlow', 'camera');
    wx.navigateTo({
      url: `/pages/camera_guide/camera_guide`
    });
  },
  goToManualInput() {
    // 设置流程标志为 'manual'
    wx.setStorageSync('currentFlow', 'manual');
    //wx.showToast({ title: '功能开发中', icon: 'none' });
    wx.navigateTo({
      url: `/pages/member_select/member_select`
    });
  }
})