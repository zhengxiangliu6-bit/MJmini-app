// pages/edit_member/edit_member.ts
const app = getApp<IAppOption>();

Page({
  data: {
    // 从全局数据中获取状态栏高度
    statusBarHeight: app.globalData.statusBarHeight,
    memberId: null as number | null,
    formData: {} as any, // 表单数据
    
    // 关系选择器相关
    relationOptions: [
      { key: 'SPOUSE', label: '配偶' }, { key: 'CHILD', label: '子女' },
      { key: 'PARENT', label: '父母' }, { key: 'OTHER', label: '其他' },
    ],
    relationOptionsIndex: -1,
    currentRelationLabel: '', // 用于在picker中显示
    // 地址选择器相关
    location: '',

  },
  onLoad(options: any) {
    if (options.id) {
      this.setData({ memberId: options.id });
      this.fetchMemberProfile(); // 加载要编辑的成员信息
    }
  },
  /**
   * 从后端加载要编辑的成员的完整信息
   */
  fetchMemberProfile() {
    const accessToken = wx.getStorageSync('accessToken');
    if (!this.data.memberId || !accessToken) return;
    
    wx.showLoading({ title: '加载中...' });
    wx.request({
      url: `https://wxminiprogram.mjjktech.com/api/members/${this.data.memberId}/`,
      method: 'GET',
      header: { 'Authorization': `Bearer ${accessToken}` },
      success: (res: any) => {
        wx.hideLoading();
        if (res.statusCode === 200) {
          const data = res.data;
          // 找到关系在 options 中的索引和标签
          const relationIndex = this.data.relationOptions.findIndex(opt => opt.key === data.relationship);

          this.setData({
            formData: data,
            relationOptionsIndex: relationIndex,
            currentRelationLabel: this.data.relationOptions[relationIndex]?.label || '',
            location: data.province ? `${data.province} ${data.city} ${data.there}` : ''
          });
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
  submitProfile() {
    const accessToken = wx.getStorageSync('accessToken');
    if (!this.data.memberId || !accessToken) return;
    wx.request({
      url: `https://wxminiprogram.mjjktech.com/api/members/${this.data.memberId}/`,
      method: 'POST',
      header: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      data: this.data.formData, // 直接提交整个表单对象
      success: (res: any) => {
        wx.hideLoading();
        if (res.statusCode === 200) {
          wx.showToast({ title: '保存成功' });
          // 通知上一个页面（家庭管理页）刷新数据
          const pages = getCurrentPages();
          if (pages.length > 1) {
            const prevPage = pages[pages.length - 2] as any;
            prevPage.fetchMembers(); // 调用上一个页面的刷新方法
          }
          setTimeout(() => { wx.navigateBack(); }, 1500);
        } else {
          wx.showToast({ title: `保存失败: ${res.data.error || ''}`, icon: 'none' });
        }
      },
    });
  },
  goBack() {
    wx.navigateBack();
  }
})