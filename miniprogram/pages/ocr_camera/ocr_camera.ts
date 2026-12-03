// pages/ocr_camera/ocr_camera.ts
const app = getApp<IAppOption>()

Page({
  data: {
    statusBarHeight: app.globalData.statusBarHeight || 20,
    flash: 'off',
    ocrType: 'bp', // 'bp' 血压, 'bg' 血糖
    pageTitle: '拍照识别'
  },

  onLoad(options: any) {
    // 获取OCR类型
    const ocrType = options.type || 'bp';
    const pageTitle = ocrType === 'bp' ? '血压仪识别' : '血糖仪识别';

    this.setData({
      ocrType,
      pageTitle
    });

    // 检查登录状态
    if (!wx.getStorageSync('accessToken')) {
      wx.showModal({
        title: '未登录',
        content: '请先完成登录',
        showCancel: false,
        success: () => {
          wx.navigateBack();
        }
      });
    }
  },

  onReady() {
    console.log('OCR相机准备就绪');
  },

  toggleFlash() {
    const newFlashState = this.data.flash === 'off' ? 'torch' : 'off';
    this.setData({ flash: newFlashState });
  },

  takePhoto() {
    const cameraContext = wx.createCameraContext();
    cameraContext.takePhoto({
      quality: 'high',
      success: (res) => {
        this.uploadForOCR(res.tempImagePath);
      },
      fail: (err) => {
        console.error('拍照失败:', err);
        wx.showToast({ title: '拍照失败', icon: 'none' });
      }
    });
  },

  uploadForOCR(filePath: string) {
    const accessToken = wx.getStorageSync('accessToken');
    if (!accessToken) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    wx.showLoading({ title: 'AI 识别中...' });

    wx.uploadFile({
      url: 'https://wxminiprogram.mjjktech.com/api/ocr/analyze/',
      filePath: filePath,
      name: 'image',
      header: { 'Authorization': `Bearer ${accessToken}` },
      formData: { 'type': this.data.ocrType },
      success: (uploadRes) => {
        wx.hideLoading();
        console.log('OCR响应:', uploadRes);

        try {
          const resData = JSON.parse(uploadRes.data);

          if (uploadRes.statusCode === 200 && resData.data) {
            // 识别成功，通过事件通道返回数据
            const eventChannel = this.getOpenerEventChannel();
            eventChannel.emit('ocrResult', {
              success: true,
              data: resData.data,
              type: this.data.ocrType
            });

            wx.showToast({ title: '识别成功', icon: 'success' });

            // 延迟返回，让用户看到成功提示
            setTimeout(() => {
              wx.navigateBack();
            }, 800);
          } else {
            console.error('OCR识别失败:', resData);
            wx.showToast({ title: resData.error || '识别失败，请重试', icon: 'none' });
          }
        } catch (e) {
          console.error('OCR解析异常:', e, uploadRes.data);
          wx.showToast({ title: '解析异常', icon: 'none' });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        console.error('OCR上传失败:', err);
        wx.showToast({ title: '上传失败，请重试', icon: 'none' });
      }
    });
  },

  goBack() {
    wx.navigateBack();
  },

  handleCameraError(e: any) {
    console.error('相机错误:', e.detail);
    wx.showModal({
      title: '相机访问失败',
      content: '请确保已授权相机权限',
      showCancel: false,
      success: () => {
        wx.navigateBack();
      }
    });
  }
});
