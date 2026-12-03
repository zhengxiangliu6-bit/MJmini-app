// pages/record_child_growth/record_child_growth.ts
const app = getApp<IAppOption>()

const getLoopArray = (start: number, end: number) => {
  const array = [];
  for (let i = start; i <= end; i++) {
    array.push(i < 10 ? '0' + i : '' + i);
  }
  return array;
}
const getMonthDay = (year: number, month: number) => {
  const days = new Date(year, month, 0).getDate();
  return getLoopArray(1, days);
}

const formatTimeForUI = (fullTime: string) => {
  if (!fullTime) return { dateStr: '--', timeStr: '--' };
  try {
    let dateObj: Date;
    if (fullTime.includes('T')) {
      dateObj = new Date(fullTime);
    } else {
      const timeWithT = fullTime.replace(' ', 'T');
      dateObj = new Date(timeWithT);
    }

    const month = (dateObj.getMonth() + 1).toString().padStart(2, '0');
    const day = dateObj.getDate().toString().padStart(2, '0');
    const hour = dateObj.getHours().toString().padStart(2, '0');
    const minute = dateObj.getMinutes().toString().padStart(2, '0');

    return {
      dateStr: `${month}-${day}`,
      timeStr: `${hour}:${minute}`
    };
  } catch (e) {
    console.error('时间格式化错误:', e, fullTime);
    return { dateStr: fullTime, timeStr: '' };
  }
}

// 儿童生长状态分类函数
const getGrowthStatus = (bmi: number | null) => {
  if (!bmi) return null;
  // 儿童BMI标准与成人不同
  if (bmi < 14) return { code: 'underweight', label: '偏瘦', color: '#faad14' };
  if (bmi < 18) return { code: 'normal', label: '正常', color: '#52c41a' };
  if (bmi < 22) return { code: 'overweight', label: '偏胖', color: '#faad14' };
  return { code: 'obese', label: '肥胖', color: '#ff4d4f' };
}

// 计算 BMI
const calculateBMI = (weight: number, height: number) => {
  if (!weight || !height) return null;
  const heightM = height / 100;
  return Math.round((weight / (heightM * heightM)) * 10) / 10;
}

Page({
  data: {
    statusBarHeight: 20,

    // === 1. 页面交互控制 ===
    showAddLayer: false,
    currentTab: 2, // 默认显示"年"视图

    // === 2. 仪表盘与列表数据 ===
    historyList: [] as any[],
    membershipId: 0,
    memberName: '',
    childInfo: null as any,
    stats: {} as any,
    chartData: [] as any[],
    chartPoints: [] as any[],
    xAxisLabels: [] as any[],
    selectedPoint: null as any,
    chartWidth: 0,
    scrollLeft: 0,
    showScrollHint: true,

    // Y轴范围（身高和体重分别计算）
    yAxisHeightMin: 50,
    yAxisHeightMax: 150,
    yAxisHeightMid: 100,
    yAxisWeightMin: 5,
    yAxisWeightMax: 50,
    yAxisWeightMid: 27.5,

    // === 2.5 历史记录分页 ===
    allRecords: [] as any[],
    displayRecords: [] as any[],
    recordsPage: 1,
    recordsPageSize: 5,
    hasMoreRecords: false,

    // === 3. 录入表单数据 ===
    date: '',
    time: '',
    formData: { height: '', weight: '', headCircumference: '' },

    // BMI 预览
    previewBMI: null as number | null,
    previewGrowthStatus: null as any,

    dateTimeArray: [] as any[][],
    dateTimeIndex: [] as number[],

    _tooltipTimer: null as any,
  },

  onLoad(options: any) {
    if (app.globalData && app.globalData.statusBarHeight) {
      this.setData({ statusBarHeight: app.globalData.statusBarHeight });
    }

    const membershipId = wx.getStorageSync('currentMembershipId') || options.membershipId;
    if (membershipId) {
      this.setData({ membershipId: parseInt(membershipId) });
    }

    this.initDateTimePicker();
    this.fetchHistoryData();
  },

  switchTab(e: any) {
    const index = e.currentTarget.dataset.index;
    if (index === this.data.currentTab) return;
    this.setData({ currentTab: index });
    this.fetchHistoryData();
  },

  fetchHistoryData() {
    const membershipId = this.data.membershipId;
    if (!membershipId) {
      wx.showToast({ title: '未找到成员信息', icon: 'none' });
      return;
    }

    const rangeMap = ['month', 'half_year', 'year', 'all'];
    const timeRange = rangeMap[this.data.currentTab];

    const token = wx.getStorageSync('accessToken');
    const url = `https://wxminiprogram.mjjktech.com/api/record/child-growth/history/${membershipId}/?range=${timeRange}`;

    wx.showLoading({ title: '加载中...' });

    wx.request({
      url: url,
      method: 'GET',
      header: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      success: (res: any) => {
        wx.hideLoading();
        console.log('儿童成长历史数据响应:', res.statusCode, res.data);

        if (res.statusCode === 200 && res.data) {
          const records = res.data.records || [];
          const stats = res.data.stats || {};
          const childInfo = res.data.child_info;
          console.log('获取到记录数:', records.length);

          // 格式化所有记录
          const formattedList = records.map((item: any) => {
            const uiTime = formatTimeForUI(item.recorded_at);
            return {
              id: item.id,
              height: item.height,
              weight: item.weight,
              bmi: item.bmi,
              head_circumference: item.head_circumference,
              growth_status: item.growth_status || getGrowthStatus(item.bmi),
              dateStr: uiTime.dateStr,
              timeStr: uiTime.timeStr,
              recorded_at: item.recorded_at
            };
          });

          // 准备图表数据（按时间正序）
          const chartData = [...records].reverse().map((item: any) => ({
            time: item.recorded_at,
            height: parseFloat(item.height),
            weight: parseFloat(item.weight),
            bmi: item.bmi ? parseFloat(item.bmi) : null
          }));

          console.log('格式化后的记录:', formattedList);

          this.setData({
            allRecords: formattedList,
            historyList: formattedList,
            memberName: res.data.member_name || '',
            childInfo: childInfo,
            stats: stats,
            chartData: chartData,
            recordsPage: 1
          });

          console.log('setData完成, allRecords长度:', this.data.allRecords.length);
          this.updateDisplayRecords();
          console.log('updateDisplayRecords完成, displayRecords长度:', this.data.displayRecords.length);
          this.renderChart();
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

  updateDisplayRecords() {
    const pageSize = this.data.recordsPageSize;
    const page = this.data.recordsPage;
    const end = page * pageSize;

    const displayRecords = this.data.allRecords.slice(0, end);
    const hasMoreRecords = end < this.data.allRecords.length;

    this.setData({ displayRecords, hasMoreRecords });
  },

  loadMoreRecords() {
    if (!this.data.hasMoreRecords) return;
    this.setData({ recordsPage: this.data.recordsPage + 1 });
    this.updateDisplayRecords();
  },

  renderChart() {
    const chartData = this.data.chartData;
    if (chartData.length === 0) return;

    // 计算 Y 轴范围（身高和体重分别计算）
    const heights = chartData.map((d: any) => d.height);
    const weights = chartData.map((d: any) => d.weight);

    const minHeight = Math.min(...heights);
    const maxHeight = Math.max(...heights);
    const minWeight = Math.min(...weights);
    const maxWeight = Math.max(...weights);

    // 留出边距
    const heightRange = maxHeight - minHeight || 20;
    const weightRange = maxWeight - minWeight || 10;

    const yAxisHeightMin = Math.floor(minHeight - heightRange * 0.1);
    const yAxisHeightMax = Math.ceil(maxHeight + heightRange * 0.1);
    const yAxisHeightMid = Math.round((yAxisHeightMin + yAxisHeightMax) / 2);

    const yAxisWeightMin = Math.floor((minWeight - weightRange * 0.1) * 10) / 10;
    const yAxisWeightMax = Math.ceil((maxWeight + weightRange * 0.1) * 10) / 10;
    const yAxisWeightMid = Math.round((yAxisWeightMin + yAxisWeightMax) / 2 * 10) / 10;

    // 计算图表宽度
    const minWidth = 500;
    const pointSpacing = 100;
    const calculatedWidth = Math.max(minWidth, chartData.length * pointSpacing + 80);
    const showScrollHint = chartData.length > 5;

    // 计算图表点的位置
    const chartPoints = chartData.map((item: any, index: number) => {
      const absoluteX = 50 + index * pointSpacing;
      const heightY = ((item.height - yAxisHeightMin) / (yAxisHeightMax - yAxisHeightMin)) * 90 + 5;
      const weightY = ((item.weight - yAxisWeightMin) / (yAxisWeightMax - yAxisWeightMin)) * 90 + 5;

      return {
        absoluteX: absoluteX,
        heightY: heightY,
        weightY: weightY,
        height: item.height,
        weight: item.weight,
        bmi: item.bmi,
        time: this.formatChartTime(item.time),
        rawTime: item.time
      };
    });

    // 生成 X 轴标签
    const xAxisLabels = chartData.map((item: any, index: number) => ({
      label: this.getShortTimeLabel(item.time),
      absoluteX: 50 + index * pointSpacing
    }));

    // 滚动到最右侧
    const scrollLeft = Math.max(0, calculatedWidth - 500);

    this.setData({
      chartPoints,
      xAxisLabels,
      chartWidth: calculatedWidth,
      scrollLeft,
      showScrollHint,
      yAxisHeightMin,
      yAxisHeightMax,
      yAxisHeightMid,
      yAxisWeightMin,
      yAxisWeightMax,
      yAxisWeightMid
    });

    if (showScrollHint) {
      setTimeout(() => {
        this.setData({ showScrollHint: false });
      }, 3000);
    }
  },

  formatChartTime(timeStr: string) {
    try {
      let date: Date;
      if (timeStr.includes('T')) {
        date = new Date(timeStr);
      } else {
        date = new Date(timeStr.replace(' ', 'T'));
      }

      const month = date.getMonth() + 1;
      const day = date.getDate();
      return `${month}/${day}`;
    } catch (e) {
      return timeStr;
    }
  },

  getShortTimeLabel(timeStr: string) {
    try {
      let date: Date;
      if (timeStr.includes('T')) {
        date = new Date(timeStr);
      } else {
        date = new Date(timeStr.replace(' ', 'T'));
      }

      const month = date.getMonth() + 1;
      const day = date.getDate();
      return `${month}/${day}`;
    } catch (e) {
      return '';
    }
  },

  onChartScroll(e: any) {
    this.setData({ scrollLeft: e.detail.scrollLeft });
    if (this.data.selectedPoint) {
      this.setData({ selectedPoint: null });
    }
  },

  onPointTap(e: any) {
    const index = e.currentTarget.dataset.index;
    const point = this.data.chartPoints[index];

    if (this.data.selectedPoint && this.data.selectedPoint.absoluteX === point.absoluteX) {
      this.setData({ selectedPoint: null });
    } else {
      let screenX = point.absoluteX - this.data.scrollLeft + 60;

      const tooltipHalfWidth = 100;
      const containerWidth = 530;
      const minX = tooltipHalfWidth + 10;
      const maxX = containerWidth - tooltipHalfWidth - 10;

      if (screenX < minX) screenX = minX;
      else if (screenX > maxX) screenX = maxX;

      const avgY = (point.heightY + point.weightY) / 2;
      const showBelow = avgY > 60;

      this.setData({
        selectedPoint: {
          ...point,
          screenX: screenX,
          showBelow: showBelow
        }
      });

      if (this.data._tooltipTimer) clearTimeout(this.data._tooltipTimer);
      const timer = setTimeout(() => {
        this.setData({ selectedPoint: null });
      }, 3000);
      this.setData({ _tooltipTimer: timer });
    }
  },

  openAddModal() {
    this.setData({
      showAddLayer: true,
      'formData.height': '',
      'formData.weight': '',
      'formData.headCircumference': '',
      previewBMI: null,
      previewGrowthStatus: null
    });
    this.initDateTimePicker();
  },

  closeAddModal() {
    this.setData({ showAddLayer: false });
  },

  goBack() {
    wx.navigateBack();
  },

  onHeightInput(e: any) {
    this.setData({ 'formData.height': e.detail.value });
    this.updatePreviewBMI();
  },

  onWeightInput(e: any) {
    this.setData({ 'formData.weight': e.detail.value });
    this.updatePreviewBMI();
  },

  onHeadInput(e: any) {
    this.setData({ 'formData.headCircumference': e.detail.value });
  },

  updatePreviewBMI() {
    const height = parseFloat(this.data.formData.height);
    const weight = parseFloat(this.data.formData.weight);

    if (height && weight) {
      const bmi = calculateBMI(weight, height);
      const status = getGrowthStatus(bmi);
      this.setData({
        previewBMI: bmi,
        previewGrowthStatus: status
      });
    } else {
      this.setData({
        previewBMI: null,
        previewGrowthStatus: null
      });
    }
  },

  initDateTimePicker() {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const currentDay = now.getDate();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();

    const years = getLoopArray(currentYear - 10, currentYear + 10);
    const months = getLoopArray(1, 12);
    const days = getMonthDay(currentYear, currentMonth);
    const hours = getLoopArray(0, 23);
    const minutes = getLoopArray(0, 59);

    const dateTimeArray = [years, months, days, hours, minutes];
    const indexYear = years.indexOf(currentYear + '');
    const indexMonth = months.indexOf((currentMonth < 10 ? '0' + currentMonth : '' + currentMonth));
    const indexDay = days.indexOf((currentDay < 10 ? '0' + currentDay : '' + currentDay));
    const indexHour = hours.indexOf((currentHour < 10 ? '0' + currentHour : '' + currentHour));
    const indexMinute = minutes.indexOf((currentMinute < 10 ? '0' + currentMinute : '' + currentMinute));

    const dateTimeIndex = [
      indexYear > -1 ? indexYear : 0,
      indexMonth > -1 ? indexMonth : 0,
      indexDay > -1 ? indexDay : 0,
      indexHour > -1 ? indexHour : 0,
      indexMinute > -1 ? indexMinute : 0
    ];

    this.setData({
      dateTimeArray,
      dateTimeIndex,
      date: `${currentYear}-${currentMonth < 10 ? '0' + currentMonth : currentMonth}-${currentDay < 10 ? '0' + currentDay : currentDay}`,
      time: `${currentHour < 10 ? '0' + currentHour : currentHour}:${currentMinute < 10 ? '0' + currentMinute : currentMinute}`
    });
  },

  changeDateTimeColumn(e: any) {
    const { column, value } = e.detail;
    const dateTimeArray = this.data.dateTimeArray;
    let dateTimeIndex = this.data.dateTimeIndex;
    dateTimeIndex[column] = value;

    if (column === 0 || column === 1) {
      const currentYearStr = dateTimeArray[0][dateTimeIndex[0]];
      const currentMonthStr = dateTimeArray[1][dateTimeIndex[1]];
      const newDays = getMonthDay(parseInt(currentYearStr), parseInt(currentMonthStr));
      dateTimeArray[2] = newDays;
      if (dateTimeIndex[2] >= newDays.length) {
        dateTimeIndex[2] = newDays.length - 1;
      }
    }
    this.setData({ dateTimeArray, dateTimeIndex });
  },

  changeDateTime(e: any) {
    const ids = e.detail.value;
    const arr = this.data.dateTimeArray;
    this.setData({
      dateTimeIndex: ids,
      date: `${arr[0][ids[0]]}-${arr[1][ids[1]]}-${arr[2][ids[2]]}`,
      time: `${arr[3][ids[3]]}:${arr[4][ids[4]]}`
    });
  },

  saveRecord() {
    const height = parseFloat(this.data.formData.height);
    const weight = parseFloat(this.data.formData.weight);

    if (!height || height < 30 || height > 250) {
      wx.showToast({ title: '请输入有效身高', icon: 'none' });
      return;
    }

    if (!weight || weight < 1 || weight > 200) {
      wx.showToast({ title: '请输入有效体重', icon: 'none' });
      return;
    }

    const membershipId = wx.getStorageSync('currentMembershipId');
    if (!membershipId) {
      wx.showToast({ title: '未找到成员信息', icon: 'none' });
      return;
    }

    const fullTime = `${this.data.date} ${this.data.time}:00`;
    const token = wx.getStorageSync('accessToken');
    const url = 'https://wxminiprogram.mjjktech.com/api/record/child-growth/add/';

    wx.showLoading({ title: '保存中...' });

    const requestData: any = {
      membership_id: parseInt(membershipId),
      height: height,
      weight: weight,
      recorded_at: fullTime,
      source: 'manual'
    };

    // 头围（可选）
    const headCircumference = parseFloat(this.data.formData.headCircumference);
    if (headCircumference && headCircumference > 20 && headCircumference < 80) {
      requestData.head_circumference = headCircumference;
    }

    wx.request({
      url: url,
      method: 'POST',
      header: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      data: requestData,
      success: (res: any) => {
        wx.hideLoading();
        if (res.statusCode === 201) {
          console.log('保存成功，返回数据:', res.data);

          this.setData({
            showAddLayer: false,
            'formData.height': '',
            'formData.weight': '',
            'formData.headCircumference': '',
            previewBMI: null,
            previewGrowthStatus: null
          });

          wx.showToast({ title: '保存成功', icon: 'success' });

          // 延迟一下再刷新数据
          setTimeout(() => {
            this.fetchHistoryData();
          }, 500);
        } else {
          wx.showToast({ title: res.data?.error || '保存失败', icon: 'none' });
        }
      },
      fail: () => {
        wx.hideLoading();
        wx.showToast({ title: '网络错误', icon: 'none' });
      }
    });
  }
});