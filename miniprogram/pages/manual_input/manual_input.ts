// pages/manual_input/manual_input.ts
const app = getApp<IAppOption>();
const TEMPLATE_ITEMS_MAP = {
  'igg_food_v1': [
    { id: 'A1', name: '牛奶', value: null as number | null },
    { id: 'A2', name: '鸡蛋', value: null as number | null },
    { id: 'A3', name: '大豆', value: null as number | null },
    { id: 'A4', name: '小麦', value: null as number | null },
  ],
  'ige_allergen_v1': [
    { id: 'B1', name: '粉尘螨', value: null as number | null },
    { id: 'B2', name: '屋尘螨', value: null as number | null },
    { id: 'B3', name: '猫毛', value: null as number | null },
    { id: 'B4', name: '狗毛', value: null as number | null },
  ],
};

Page({
  data: {
    // 从全局数据中获取状态栏高度
    statusBarHeight: app.globalData.statusBarHeight,
    isFormValid: false, // 控制提交按钮是否可用

    // 【核心】数据驱动的检测项列表
    // 未来您可以从API获取这个列表
    testItems: [] as any[],
  },

  onLoad() {
    const templateId = wx.getStorageSync('currentTemplateId');
    if (!templateId) {
      wx.showModal({
        title: '错误',
        content: '无法获取检测类型，请返回首页重试。',
        showCancel: false,
        success: () => wx.navigateBack()
      });
      return;
    }
    const itemsForCurrentTemplate = TEMPLATE_ITEMS_MAP[templateId] || [];
    this.setData({
      testItems: itemsForCurrentTemplate
    });
    this.validateForm();
  },

  /**
   * 当用户点击数字按钮时触发
   */
  selectValue(e: any) {
    const { itemId, value } = e.currentTarget.dataset;
    const newTestItems = this.data.testItems.map(item => {
      if (item.id === itemId) {
        return { ...item, value: item.value === value ? null : value };
      }
      return item;
    });
    this.setData({ testItems: newTestItems });
    this.validateForm();
  },

  /**
   * 校验表单是否所有项都已选择
   */
  validateForm() {
    // 使用 .every() 方法检查是否所有项的 value 都不为 null
    const { testItems } = this.data;
    const isValid = testItems.length > 0 && testItems.every(item => item.value !== null);
    this.setData({ isFormValid: isValid });
  },

  /**
   * 提交结果
   */
  submitResults() {
    if (!this.data.isFormValid) return;

    // 1. 初始化后端期望的数据结构
    const formattedResults = {
      raw_array: [] as (number | null)[],
      interpretation: {} as Record<string, number | null>
    };

    // 2. 遍历 testItems 数组，填充这个结构
    // 数组的索引 index 决定了项目是 T几 (index 0 -> T1, index 1 -> T2, ...)
    this.data.testItems.forEach((item, index) => {
      const key = `T${index + 1}`; // 生成 T1, T2, T3...
      
      // 填充 interpretation 对象
      formattedResults.interpretation[key] = item.value;
      
      // 填充 raw_array 数组
      formattedResults.raw_array.push(item.value);
    });

    // 打印检查一下，这次的结构就和拍照流程的完全一样了！
    console.log('准备提交的、已格式化的结果:', formattedResults);

    // 3. 后续的 wx.request 逻辑保持不变，只是提交的数据变成了 formattedResults
    const accessToken = wx.getStorageSync('accessToken');
    const membershipId = wx.getStorageSync('currentMembershipId');
    const detectionTypeId = wx.getStorageSync('currentDetectionTypeId');
    const templateId = wx.getStorageSync('currentTemplateId');

    if (!accessToken || !membershipId || !detectionTypeId || !templateId) {
      wx.showToast({ title: '关键信息丢失，请重试', icon: 'none' });
      return;
    }
    
    wx.showLoading({ title: '正在提交...' });

    wx.request({
      url: 'https://wxminiprogram.mjjktech.com/api/submit-manual-result/',
      method: 'POST',
      header: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      data: {
        member_id: membershipId,
        detection_type_id: detectionTypeId,
        template_id: templateId,
        detection_result: formattedResults // 【核心】使用我们新构建的对象
      },
      success: (res: any) => {
        wx.hideLoading();
        if (res.statusCode === 201 && res.data.id) {
          const recordId = res.data.id;
          wx.showToast({ title: '提交成功!', icon: 'success', duration: 1000 });
          setTimeout(() => {
            wx.navigateTo({
              url: `/pages/personal-info/personal-info?id=${recordId}`
            });
          }, 1000);
        } else {
          wx.showToast({ title: `提交失败: ${res.data.error || '请重试'}`, icon: 'none' });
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
})