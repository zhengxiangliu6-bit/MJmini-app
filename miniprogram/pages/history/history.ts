// pages/history/history.ts
const app = getApp<IAppOption>();

Page({
  data: {
    // 从全局数据中获取状态栏高度
    statusBarHeight: app.globalData.statusBarHeight,
    allData: [] as any[], // 存储从后端获取的完整层级数据
    families: [] as any[], // 仅用于picker的家庭列表
    currentFamilyIndex: 0,
    currentMemberIndex: 0,
    // 【修改】currentMembers 现在也应该是 data 的一部分，用于驱动 WXML
    currentMembers: [] as any[], 
    currentRecords: [] as any[], // 当前要显示的记录列表
  },
  onShow() {
    this.fetchHistoryData();
  },

  /**
   * 从后端获取所有数据
   */
  fetchHistoryData() {
    const accessToken = wx.getStorageSync('accessToken');
    if (!accessToken) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }
    wx.showLoading({ title: '加载中...' });
    wx.request({
      url: 'https://wxminiprogram.mjjktech.com/api/history/',
      method: 'GET',
      header: { 'Authorization': `Bearer ${accessToken}` },
      success: (res: any) => {
        wx.hideLoading();
        if (res.statusCode === 200) {
          this.setData({
            allData: res.data,
            // 提取家庭名称用于picker
            families: res.data.map((f: any) => ({id: f.id, name: f.name})),
            currentFamilyIndex: 0,
            currentMemberIndex: 0,
          });
          // 数据加载后，更新要显示的记录列表
          this.updateDisplayedRecords();
        } else {
          wx.showToast({ title: '加载失败', icon: 'none' });
        }
      },
      fail: () => { 
        wx.hideLoading();
        wx.showToast({ title: '网络错误', icon: 'none' });
      }  
    });
  },
  
  /**
   * 【核心】根据当前选中的家庭和成员，更新要显示的记录列表
   */
  updateDisplayedRecords() {
    const { allData, currentFamilyIndex, currentMemberIndex } = this.data;
    if (allData.length > 0) {
      const currentFamily = allData[currentFamilyIndex];
      if (currentFamily && currentFamily.members.length > 0) {
        const currentMember = currentFamily.members[currentMemberIndex];
        this.setData({
          currentRecords: currentMember.records || []
        });
      } else {
        this.setData({ currentRecords: [] });
      }
    }
  },
  updateDisplayedContent() {
    const { allData, currentFamilyIndex, currentMemberIndex } = this.data;

    if (!allData || allData.length === 0) {
      this.setData({ currentMembers: [], currentRecords: [] });
      return;
    }

    const currentFamily = allData[currentFamilyIndex];
    if (!currentFamily || !currentFamily.members) {
      this.setData({ currentMembers: [], currentRecords: [] });
      return;
    }
    
    const currentMembers = currentFamily.members;
    // 【新增】更新 data 中的 currentMembers
    this.setData({ currentMembers });

    if (currentMembers.length > 0 && currentMembers[currentMemberIndex]) {
      const currentMember = currentMembers[currentMemberIndex];
      this.setData({
        currentRecords: currentMember.records || []
      });
    } else {
      this.setData({ currentRecords: [] });
    }
  },


  onFamilyChange(e: any) {
    const newIndex = parseInt(e.detail.value, 10);
    this.setData({
      currentFamilyIndex: newIndex,
      currentMemberIndex: 0, // 切换家庭后，默认选中第一个成员
    });
    this.updateDisplayedContent();
  },

  onMemberChange(e: any) {
    const newIndex = e.currentTarget.dataset.index;
    this.setData({ currentMemberIndex: newIndex });
    this.updateDisplayedContent();
  },

  /**
   * 【新增】预览历史记录中的图片
   */
  previewHistoryImage(e: any) {
    const currentUrl = e.currentTarget.dataset.url;
    if (currentUrl) {
      wx.previewImage({
        current: currentUrl,
        urls: [currentUrl] // 因为是缩略图，我们只预览当前这一张
      });
    }
  },
  /**
   * 【修改】根据记录的完成状态，决定跳转到哪里
   */
  goToResult(e: any) {
    // 【修改】我们不再需要复杂的循环查找，因为 WXML 中已经可以把整个 record 对象传过来
    const record = e.currentTarget.dataset.record;
    
    if (!record || !record.id) {
      console.error('无法获取到记录对象');
      wx.showToast({ title: '无法打开该记录', icon: 'none' });
      return;
    }

    const status = record.status; // 使用后端返回的 status_text 字段
    console.log(`用户点击记录ID: ${record.id}, 状态: ${status}`);

    if (status === 'completed' || status === 'report_generated' || status === 'failed') {
      wx.navigateTo({
        url: `/pages/test-results/test-results?id=${record.id}`
      });
    } else {
      wx.navigateTo({
        url: `/pages/personal-info/personal-info?id=${record.id}`
      });
    }
  },
  goBack() {
    wx.switchTab({
      url: '/pages/my_profile/my_profile'
    });
  },
  goToCamera() {
    wx.reLaunch({
      url: '/pages/first_page/first_page'
    });
  }
})