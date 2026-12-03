// pages/edit_profile/edit_profile.ts
const app = getApp<IAppOption>();

Page({
  data: {
    // 从全局数据中获取状态栏高度
    statusBarHeight: app.globalData.statusBarHeight,
    // formData 的结构与 UserData 模型完全一致
    formData: {
      name: '',
      gender: '',
      birth_date: '',
      province: '',
      city: '',
      district: '',
      // phone 字段我们不在这里修改，因为它通常通过登录绑定
    } as any
  },

  onLoad() {
    this.fetchUserProfile();
  },

  /**
   * 从后端获取当前用户的已有资料，并预填充表单
   */
  fetchUserProfile() {
    const accessToken = wx.getStorageSync('accessToken');
    if (!accessToken) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '加载中...' });
    wx.request({
      url: 'https://wxminiprogram.mjjktech.com/api/profile/',
      method: 'GET',
      header: { 'Authorization': `Bearer ${accessToken}` },
      success: (res: any) => {
        wx.hideLoading();
        if (res.statusCode === 200) {
          // 只设置 data 中存在的字段，防止覆盖
          this.setData({
            'formData.name': res.data.name || '',
            'formData.gender': res.data.gender || '',
            'formData.birth_date': res.data.birth_date || '',
            'formData.province': res.data.province || '',
            'formData.city': res.data.city || '',
            'formData.district': res.data.district || '',
          });
        } else {
          wx.showToast({ title: '资料加载失败', icon: 'none' });
        }
      }
    });
  },
  
  /**
   * 通用的表单字段变更处理函数
   */
  onFieldChange(e: any) {
    const field = e.currentTarget.dataset.field as string;
    const value = e.detail.value;
    console.log(`字段 [${field}] 的值变更为:`, value); // 增加诊断日志
    this.setData({
      [`formData.${field}`]: value
    });
  },

  /**
   * 地区选择器的特殊处理
   */
  onRegionChange(e: any) {
    const region = e.detail.value;
    console.log('地区变更为:', region); // 增加诊断日志
    this.setData({
      'formData.province': region[0],
      'formData.city': region[1],
      'formData.district': region[2],
    });
  },

  /**
   * 提交更新后的个人资料
   */
  submitProfile() {
    const accessToken = wx.getStorageSync('accessToken');
    if (!accessToken) return;

    // (可选) 在这里可以增加表单校验逻辑
    if (!this.data.formData.name) {
        wx.showToast({ title: '姓名不能为空', icon: 'none' });
        return;
    }

    wx.showLoading({ title: '正在保存...' });
    wx.request({
      url: 'https://wxminiprogram.mjjktech.com/api/profile/',
      method: 'POST',
      header: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      data: this.data.formData,
      success: (res: any) => {
        wx.hideLoading();
        if (res.statusCode === 200) {
          wx.showToast({ title: '保存成功', icon: 'success' });
          
          // 更新全局数据 (可选，但推荐)
          if (app.globalData.userData) {
              Object.assign(app.globalData.userData, this.data.formData);
          }
          
          // 延时后返回上一页，让用户看到提示
          setTimeout(() => {
            wx.navigateBack();
          }, 1500);
        } else {
          wx.showToast({ title: '保存失败，请重试', icon: 'none' });
        }
      },
      fail: () => {
        wx.hideLoading();
        wx.showToast({ title: '网络请求失败', icon: 'none' });
      }
    });
  },

  goBack() {
    wx.navigateBack();
  }
})