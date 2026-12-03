Page({
  data: {
    type: 'bp', // 接收参数：bp | bg
    statusText: '数值正常',
    statusClass: 'normal',
    gaugePercent: 50, // 仪表盘位置 0-100
  },

  onLoad(options) {
    // 1. 接收上一个页面传来的 type
    // 如果 options.type 存在则使用，否则默认 bp
    const reportType = options.type || 'bp';
    
    this.setData({
      type: reportType
    });

    // 2. 根据类型设置页面标题
    wx.setNavigationBarTitle({
      title: reportType === 'bp' ? '血压健康分析' : '血糖健康分析'
    });

    // 3. 模拟一下仪表盘动态效果
    this.simulateAnalysis(reportType);
  },

  simulateAnalysis(type) {
    // 模拟数据分析逻辑
    if (type === 'bg') {
      // 假设血糖有点高
      this.setData({
        statusText: '轻度偏高',
        statusClass: 'warn',
        gaugePercent: 75 // 指针偏右
      });
    } else {
      // 血压正常
      this.setData({
        statusText: '数值正常',
        statusClass: 'normal',
        gaugePercent: 50 // 指针居中
      });
    }
  }
});