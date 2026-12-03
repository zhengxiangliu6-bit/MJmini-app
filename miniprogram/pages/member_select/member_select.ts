const app = getApp<IAppOption>();
Page({
  data: {
    // 从全局数据中获取状态栏高度
    statusBarHeight: app.globalData.statusBarHeight,
    // 从后端获取的完整数据
    allFamilyData: [] as any[],
    // 用于驱动 picker 的家庭列表
    families: [] as any[],
    // 当前选中的家庭下的成员列表
    currentMembers: [] as any[],
    
    currentFamilyIndex: 0,
  },
  onLoad() {
    const detectionTypeId = wx.getStorageSync('currentDetectionTypeId');
    const templateId = wx.getStorageSync('currentTemplateId');
    // 接收从首页传来的 ID
    this.setData({
      templateId: templateId,
      detectionTypeId: detectionTypeId
    });
    this.fetchFamilyAndMembers();
  },
  fetchFamilyAndMembers() {
    const accessToken = wx.getStorageSync('accessToken');
    if (!accessToken) return;
    wx.showLoading({ title: '加载中...' });
    // 复用 history 接口
    wx.request({
      url: 'https://wxminiprogram.mjjktech.com/api/history/',
      method: 'GET',
      header: { 'Authorization': `Bearer ${accessToken}` },
      success: (res: any) => {
        wx.hideLoading();
        if (res.statusCode === 200) {
          this.setData({
            allFamilyData: res.data,
            families: res.data.map((f: any) => ({id: f.id, name: f.name})),
            currentFamilyIndex: 0,
          });
          // 初始加载后，更新一次成员列表
          this.updateDisplayedMembers();
        }
      }
    });
  },
  
  /**
   * 当用户切换家庭时触发
   */
  onFamilyChange(e: any) {
    const newIndex = parseInt(e.detail.value, 10);
    this.setData({
      currentFamilyIndex: newIndex
    });
    // 更新成员列表
    this.updateDisplayedMembers();
  },
  
  /**
   * 【核心】根据当前选中的家庭，更新成员列表
   */
  updateDisplayedMembers() {
    const { allFamilyData, currentFamilyIndex } = this.data;
    if (allFamilyData.length > 0) {
      const currentFamily = allFamilyData[currentFamilyIndex];
      this.setData({
        currentMembers: currentFamily?.members || []
      });
    }
  },
  goBack() {
    wx.navigateBack();
  },
  onMemberSelect(e:any) {
    const membershipId = e.currentTarget.dataset.membershipId;
    if (!membershipId) {
      wx.showToast({ title: '选择成员失败', icon: 'none' });
      return;
    }

    wx.setStorageSync('currentMembershipId', membershipId);
    console.log(`已将当前操作成员ID (${membershipId}) 存入缓存。`);
    // 1. 从缓存中读取流程标志
    const currentFlow = wx.getStorageSync('currentFlow');
    console.log('当前流程是:', currentFlow); // 方便调试

    const detectionTypeId = wx.getStorageSync('currentDetectionTypeId');
    console.log('当前业务类型:', detectionTypeId);

    // === 情况 A: 血糖记录 (假设你在首页设置的id是 'bg' 或 'blood_sugar') ===
    if (detectionTypeId === 'blood_sugar') {
      wx.navigateTo({
        url: '/pages/record_blood_sugar/record_blood_sugar'
      });
      return; // 跳转后直接结束，不执行后面的代码
    }

    // === 情况 B: 血压记录 ===
    if (detectionTypeId === 'blood_pressure') {
      wx.navigateTo({
        url: '/pages/record_blood_pressure/record_blood_pressure'
      });
      return;
    }
    // === 情况 C: 快速记录 ===
    if (detectionTypeId === 'quick_record') {
      wx.navigateTo({
        url: '/pages/demo_monitor/demo_monitor'
      });
      return;
    }

    // === 情况 D: 体重/BMI记录 ===
    if (detectionTypeId === 'weight') {
      wx.navigateTo({
        url: '/pages/record_weight/record_weight'
      });
      return;
    }

    // === 情况 E: 儿童成长记录 ===
    if (detectionTypeId === 'child_growth') {
      wx.navigateTo({
        url: '/pages/record_child_growth/record_child_growth'
      });
      return;
    }

    // 2. 根据标志决定跳转路径
    if (currentFlow === 'camera') {
      // 如果是拍照流程，跳转到相机页面
      wx.navigateTo({
        url: `/pages/index/index`
      });
    } else if (currentFlow === 'manual') {
      // 如果是手动录入流程，跳转到手动录入页面
      wx.navigateTo({
        url: `/pages/manual_input/manual_input`
      });
    } else {
      // 如果标志丢失，提示
      wx.showToast({ title: '流程错误，请重试', icon: 'none' });
      console.error("在成员选择页丢失了 'currentFlow' 标志!");
    }
    //wx.navigateTo({
    //  url: `/pages/index/index`
    //});
  }
})