// pages/quick_record/quick_record.ts
const app = getApp<IAppOption>()

Page({
  data: {
    statusBarHeight: 20,
    
    // 默认数据
    timeSections: [
      { id: 'morning', title: '清晨时段', timeRange: '06:00 - 09:00', expanded: true, status: 'pending' },
      { id: 'noon', title: '午间时段', timeRange: '11:00 - 13:00', expanded: false, status: 'pending' },
      { id: 'night', title: '晚间时段', timeRange: '18:00 - 22:00', expanded: false, status: 'pending' }
    ],
    formData: {},

    // === 新增：弹窗控制数据 ===
    showCustomModal: false,
    tempTitle: '', // 临时存储输入的标题
    tempTime: '22:00' // 临时存储选择的时间
  },

  onLoad() {
    if (app.globalData && app.globalData.statusBarHeight) {
      this.setData({ statusBarHeight: app.globalData.statusBarHeight });
    }
  },

  // 1. 切换折叠
  toggleSection(e: any) {
    const id = e.currentTarget.dataset.id;
    const newSections = this.data.timeSections.map(sec => {
      if (sec.id === id) return { ...sec, expanded: !sec.expanded };
      return sec; 
    });
    this.setData({ timeSections: newSections });
  },

  // 2. 通用输入
  onInput(e: any) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [`formData.${field}`]: e.detail.value });
  },
  // 返回上一页
  goBack() {
    wx.navigateBack();
  },

  // 3. 模拟 OCR
  handleOCR(e: any) {
    const type = e.currentTarget.dataset.type;
    const sectionId = e.currentTarget.dataset.section;
    wx.showActionSheet({
      itemList: ['拍照', '相册'],
      success: () => {
        wx.showLoading({ title: '识别中...' });
        setTimeout(() => {
          wx.hideLoading();
          if (type === 'bp') {
            this.setData({
              [`formData.${sectionId}_bp_high`]: 120,
              [`formData.${sectionId}_bp_low`]: 80,
              [`formData.${sectionId}_bp_pulse`]: 75
            });
          } else {
            this.setData({ [`formData.${sectionId}_bg_value`]: 6.2 });
          }
          wx.showToast({ title: '已填入', icon: 'success' });
        }, 800);
      }
    })
  },

  // 1. 打开弹窗
  openCustomModal() {
    this.setData({
      showCustomModal: true,
      tempTitle: '',     // 清空上次输入
      tempTime: '22:00'  // 重置时间
    });
  },

  // 2. 关闭弹窗
  closeCustomModal() {
    this.setData({ showCustomModal: false });
  },

  // 3. 监听弹窗标题输入
  onTempTitleInput(e: any) {
    this.setData({ tempTitle: e.detail.value });
  },

  // 4. 监听弹窗时间选择
  onTempTimeChange(e: any) {
    this.setData({ tempTime: e.detail.value });
  },

  // 5. 【核心】确认添加
  confirmAddSlot() {
    const { tempTitle, tempTime } = this.data;

    // 简单校验
    if (!tempTitle.trim()) {
      wx.showToast({ title: '请输入时段名称', icon: 'none' });
      return;
    }

    // 构造新卡片数据
    const newId = `custom_${new Date().getTime()}`;
    const newSlot = {
      id: newId,
      title: tempTitle,           // 用户输入的标题
      timeRange: tempTime,        // 用户选择的时间点
      expanded: true,             // 默认展开
      status: 'pending'
    };

    // 加入列表
    const newSections = [...this.data.timeSections, newSlot];
    
    this.setData({
      timeSections: newSections,
      showCustomModal: false // 关闭弹窗
    });

    // 滚动到底部
    wx.pageScrollTo({ scrollTop: 9999, duration: 300 });

    wx.showToast({ title: '添加成功', icon: 'success' });
  },
  
  // 5. 【核心】分流保存逻辑
  saveSection(e: any) {
    const id = e.currentTarget.dataset.id;
    const data = this.data.formData;
    
    // --- A. 提取血压数据 ---
    const bpData = {
      high: data[`${id}_bp_high`],
      low: data[`${id}_bp_low`],
      pulse: data[`${id}_bp_pulse`],
      recordTime: new Date().toLocaleString() // 实际应使用格式化时间
    };
    
    // --- B. 提取血糖数据 ---
    const bgData = {
      value: data[`${id}_bg_value`],
      recordTime: new Date().toLocaleString()
    };

    let savedCount = 0;

    // 检查是否有血压数据需要保存
    if (bpData.high && bpData.low) {
      console.log('【保存到血压数据库】:', bpData);
      // TODO: wx.request({ url: '/api/bp/save', data: bpData ... })
      savedCount++;
    }

    // 检查是否有血糖数据需要保存
    if (bgData.value) {
      console.log('【保存到血糖数据库】:', bgData);
      // TODO: wx.request({ url: '/api/bg/save', data: bgData ... })
      savedCount++;
    }

    // 交互反馈
    if (savedCount > 0) {
      wx.showToast({ title: '记录已保存', icon: 'success' });
      // 标记该卡片为已完成并收起
      const newSections = this.data.timeSections.map(sec => {
        if(sec.id === id) return { ...sec, status: 'done', expanded: false };
        return sec;
      });
      this.setData({ timeSections: newSections });
    } else {
      wx.showToast({ title: '请至少填写一项', icon: 'none' });
    }
  }
})