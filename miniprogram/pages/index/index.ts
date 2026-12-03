// pages/index/index.ts
const app = getApp<IAppOption>()

Page({
  data: {
    // 从全局数据中获取状态栏高度
    statusBarHeight: app.globalData.statusBarHeight,
    flash: 'off',//设置为常关
    // 【新增】用于存储从上个页面接收的所有关键ID
    membershipId: null as number | null,
  },
  goToHistory() {
    // 跳转前检查登录状态
    if (!wx.getStorageSync('accessToken')) {
      this.setData({ showAuthPanel: true });
      setTimeout(() => { this.setData({ showAuthPanelAnimate: true }); }, 50);
      return;
    }
    wx.navigateTo({
      url: '/pages/history/history'
    });
  },
  onLoad(options: any) {
    // 可以在这里加一个最终的登录状态检查，如果因为某种原因没登录就跳进来了，就踢回首页
    if (!wx.getStorageSync('accessToken')) {
      wx.showModal({
        title: '未登录',
        content: '请先返回首页完成登录',
        showCancel: false,
        success: () => {
          wx.reLaunch({ url: '/pages/first_page/first_page' });
        }
      });
    }
  },
  onReady() {
    // 可以在这里再次确保闪光灯是打开的
    //this.setData({
    //  flash: 'torch'
    //});
    console.log('相机准备就绪，闪光灯已默认开启。');
  },

  // --- 以下是原有的拍照和闪光灯逻辑，保持不变 ---
  toggleFlash() {
    const newFlashState = this.data.flash === 'off' ? 'torch' : 'off';
    this.setData({
      flash: newFlashState
    });
  },

  // takePhoto 函数现在非常纯粹，只负责拍照和上传
  takePhoto() {
    const cameraContext = wx.createCameraContext();
    cameraContext.takePhoto({
      quality: 'high',
      success: (res) => {
        this.uploadPhotoAndNavigate(res.tempImagePath);
      },
      fail: () => { wx.showToast({ title: '拍照失败', icon: 'none' }); }
    });
  },
  uploadPhotoAndNavigate(filePath: string) {
    const accessToken = wx.getStorageSync('accessToken');
    // 从全局获取当前要操作的成员ID
    const membershipId = wx.getStorageSync('currentMembershipId'); 
    const detectionTypeId = wx.getStorageSync('currentDetectionTypeId');
    const templateId = wx.getStorageSync('currentTemplateId');
    if (!accessToken) return; // 再次检查
    wx.showLoading({ title: '正在上传照片...' });
    const formData: { 
      member_id?: string,  
      detection_type_id?: string,
      template_id?: string
    } = {};
    // 如果有成员ID，就把它加进去
    if (membershipId) {
      formData.member_id = membershipId;
    }
    if (detectionTypeId) {
      formData.detection_type_id = detectionTypeId;
    }
    if (templateId) {
      formData.template_id = templateId;
    }
    wx.uploadFile({
      url: 'https://wxminiprogram.mjjktech.com/api/upload-photo/',
      filePath: filePath,
      name: 'photo',
      header: { 'Authorization': `Bearer ${accessToken}`},
      formData: formData, 
      success: (res) => {
        wx.hideLoading();
        if (res.statusCode === 201) {
          const responseData = JSON.parse(res.data);
          wx.navigateTo({
            url: `/pages/personal-info/personal-info?id=${responseData.id}`
          });
        } else {
          wx.showToast({ title: '照片上传失败', icon: 'none' });
        }
      },
      fail: () => {
        wx.hideLoading();
        wx.showToast({ title: '服务器连接失败', icon: 'none' });
      }
    });
  },
  goBack() {
    wx.navigateBack();
  },
  
  handleCameraError(e) {
    console.error('相机错误:', e.detail);
  }
})
