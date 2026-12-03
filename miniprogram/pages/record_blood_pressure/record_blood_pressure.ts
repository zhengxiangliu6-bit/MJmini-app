// pages/record_blood_pressure/record_blood_pressure.ts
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
    // 处理后端返回的时间字符串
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

Page({
  data: {
    statusBarHeight: 20,

    // === 1. 页面交互控制 ===
    showAddLayer: false,
    currentTab: 0,

    // === 2. 仪表盘与列表数据 ===
    historyList: [] as any[],
    membershipId: 0,
    memberName: '',
    avgSystolic: 0,
    avgDiastolic: 0,
    chartData: [] as any[],
    chartPoints: [] as any[],
    xAxisLabels: [] as any[],
    selectedPoint: null as any,
    chartWidth: 0,
    scrollLeft: 0,
    showScrollHint: true,

    // === 2.5 历史记录筛选和分页 ===
    allRecords: [] as any[],
    displayRecords: [] as any[],
    recordsPage: 1,
    recordsPageSize: 5,
    hasMoreRecords: false,

    // === 3. 录入表单数据 ===
    date: '',
    time: '',
    tempImage: '',
    bpData: { high: '', low: '', pulse: '' },

    dateTimeArray: [] as any[][],
    dateTimeIndex: [] as number[],
  },

  onLoad(options: any) {
    if (app.globalData && app.globalData.statusBarHeight) {
      this.setData({ statusBarHeight: app.globalData.statusBarHeight });
    }

    // 获取成员ID
    const membershipId = wx.getStorageSync('currentMembershipId') || options.membershipId;
    if (membershipId) {
      this.setData({ membershipId: parseInt(membershipId) });
    }

    this.initDateTimePicker();
    this.fetchHistoryData();
  },

  // 切换 Tab 的逻辑
  switchTab(e: any) {
    const index = e.currentTarget.dataset.index;
    if (index === this.data.currentTab) return;

    this.setData({ currentTab: index });

    // 根据 tab 重新请求图表数据
    this.fetchHistoryData();
  },

  fetchHistoryData() {
    const membershipId = this.data.membershipId;
    if (!membershipId) {
      wx.showToast({ title: '未找到成员信息', icon: 'none' });
      return;
    }

    // 根据当前 tab 确定时间范围
    const rangeMap = ['day', 'week', 'month', 'year'];
    const timeRange = rangeMap[this.data.currentTab];

    const token = wx.getStorageSync('accessToken');
    const url = `https://wxminiprogram.mjjktech.com/api/record/bp/history/${membershipId}/?range=${timeRange}`;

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

        if (res.statusCode === 200 && res.data) {
          const records = res.data.records || [];
          const stats = res.data.stats || {};

          // 格式化所有记录
          const formattedList = records.map((item: any) => {
            const uiTime = formatTimeForUI(item.recorded_at);
            return {
              id: item.id,
              systolic: item.systolic,
              diastolic: item.diastolic,
              pulse: item.pulse,
              dateStr: uiTime.dateStr,
              timeStr: uiTime.timeStr,
              recorded_at: item.recorded_at
            };
          });

          // 准备图表数据 (按时间倒序转为正序)
          const chartData = [...records].reverse().map((item: any) => ({
            time: item.recorded_at,
            systolic: item.systolic,
            diastolic: item.diastolic
          }));

          this.setData({
            allRecords: formattedList,
            historyList: formattedList,
            memberName: res.data.member_name || '',
            avgSystolic: stats.avg_systolic || 0,
            avgDiastolic: stats.avg_diastolic || 0,
            chartData: chartData,
            recordsPage: 1
          });

          // 初始化显示记录(默认显示前5条)
          this.updateDisplayRecords();

          // 渲染图表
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
    let filtered = this.data.allRecords;

    // 分页显示
    const pageSize = this.data.recordsPageSize;
    const page = this.data.recordsPage;
    const end = page * pageSize;

    const displayRecords = filtered.slice(0, end);
    const hasMoreRecords = end < filtered.length;

    this.setData({
      displayRecords,
      hasMoreRecords
    });
  },

  loadMoreRecords() {
    if (!this.data.hasMoreRecords) return;

    this.setData({
      recordsPage: this.data.recordsPage + 1
    });

    this.updateDisplayRecords();
  },

  renderChart() {
    const chartData = this.data.chartData;
    if (chartData.length === 0) return;

    // 血压Y轴范围: 40-200 mmHg
    const maxValue = 200;
    const minValue = 40;

    // 计算图表宽度
    const minWidth = 600;
    const pointSpacing = 120;
    const calculatedWidth = Math.max(minWidth, chartData.length * pointSpacing);

    // 显示滑动提示(超过5个点时)
    const showScrollHint = chartData.length > 5;

    // 计算图表点的绝对位置(rpx)
    const chartPoints = chartData.map((item: any, index: number) => {
      const absoluteX = 60 + index * pointSpacing;

      // 收缩压Y坐标百分比
      const systolicY = ((item.systolic - minValue) / (maxValue - minValue)) * 90 + 5;
      // 舒张压Y坐标百分比
      const diastolicY = ((item.diastolic - minValue) / (maxValue - minValue)) * 90 + 5;

      return {
        absoluteX: absoluteX,
        systolicY: systolicY,
        diastolicY: diastolicY,
        systolic: item.systolic,
        diastolic: item.diastolic,
        time: this.formatChartTime(item.time),
        rawTime: item.time
      };
    });

    // 生成X轴标签
    const xAxisLabels = chartData.map((item: any, index: number) => {
      return {
        label: this.getShortTimeLabel(item.time),
        absoluteX: 60 + index * pointSpacing
      };
    });

    // 滚动到最右侧(最新数据)
    const scrollLeft = Math.max(0, calculatedWidth - 600);

    this.setData({
      chartPoints,
      xAxisLabels,
      chartWidth: calculatedWidth,
      scrollLeft,
      showScrollHint
    });

    // 3秒后隐藏滑动提示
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
      const hour = date.getHours().toString().padStart(2, '0');
      const minute = date.getMinutes().toString().padStart(2, '0');
      return `${month}/${day} ${hour}:${minute}`;
    } catch (e) {
      console.error('图表时间格式化错误:', e, timeStr);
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

      const currentTab = this.data.currentTab;

      if (currentTab === 0) {
        const hour = date.getHours().toString().padStart(2, '0');
        const minute = date.getMinutes().toString().padStart(2, '0');
        return `${hour}:${minute}`;
      } else {
        const month = date.getMonth() + 1;
        const day = date.getDate();
        return `${month}/${day}`;
      }
    } catch (e) {
      console.error('X轴时间标签格式化错误:', e, timeStr);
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

      // 防止提示框超出边界
      const tooltipHalfWidth = 80;
      const minX = tooltipHalfWidth + 10;
      const maxX = 750 - tooltipHalfWidth - 10;

      if (screenX < minX) {
        screenX = minX;
      } else if (screenX > maxX) {
        screenX = maxX;
      }

      // 判断提示框显示位置
      const showBelow = point.systolicY > 60;

      this.setData({
        selectedPoint: {
          ...point,
          screenX: screenX,
          showBelow: showBelow
        }
      });

      setTimeout(() => {
        this.setData({ selectedPoint: null });
      }, 3000);
    }
  },

  openAddModal() {
    this.setData({ showAddLayer: true });
    this.initDateTimePicker();
  },
  closeAddModal() {
    this.setData({ showAddLayer: false });
  },
  goBack() {
    wx.navigateBack();
  },
  onBpInput(e: any) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [`bpData.${field}`]: e.detail.value });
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
      dateTimeArray: dateTimeArray,
      dateTimeIndex: dateTimeIndex,
      date: `${currentYear}-${currentMonth < 10 ? '0' + currentMonth : currentMonth}-${currentDay < 10 ? '0' + currentDay : currentDay}`,
      time: `${currentHour < 10 ? '0' + currentHour : currentHour}:${currentMinute < 10 ? '0' + currentMinute : currentMinute}`
    });
  },
  changeDateTimeColumn(e: any) {
    const { column, value } = e.detail;
    const data = this.data;
    const dateTimeArray = data.dateTimeArray;
    let dateTimeIndex = data.dateTimeIndex;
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
  handleOCR() {
    // 跳转到 OCR 相机页面进行拍照识别
    wx.navigateTo({
      url: '/pages/ocr_camera/ocr_camera?type=bp',
      events: {
        // 监听 OCR 结果返回
        ocrResult: (result: any) => {
          console.log('收到OCR结果:', result);
          if (result.success && result.data) {
            const ocrData = result.data;
            this.setData({
              bpData: {
                high: String(ocrData.systolic || ''),
                low: String(ocrData.diastolic || ''),
                pulse: String(ocrData.pulse || '')
              }
            });
          }
        }
      }
    });
  },
  saveRecord() {
    if (!this.data.bpData.high || !this.data.bpData.low) {
      wx.showToast({ title: '请填写完整数据', icon: 'none' });
      return;
    }

    const membershipId = wx.getStorageSync('currentMembershipId');
    if (!membershipId) {
      wx.showToast({ title: '未找到成员信息', icon: 'none' });
      return;
    }

    const fullTime = `${this.data.date} ${this.data.time}:00`;
    const token = wx.getStorageSync('accessToken');
    const url = 'https://wxminiprogram.mjjktech.com/api/record/bp/add/';

    wx.showLoading({ title: '保存中...' });

    const onSuccess = (serverRecord: any) => {
      wx.hideLoading();

      this.setData({
        showAddLayer: false,
        'bpData.high': '',
        'bpData.low': '',
        'bpData.pulse': '',
        tempImage: ''
      });

      // 刷新历史记录和图表
      this.fetchHistoryData();

      wx.showToast({ title: '保存成功', icon: 'success' });
    };

    if (this.data.tempImage) {
      wx.uploadFile({
        url: url,
        filePath: this.data.tempImage,
        name: 'image',
        header: { 'Authorization': `Bearer ${token}` },
        formData: {
          'membership_id': membershipId,
          'systolic': this.data.bpData.high,
          'diastolic': this.data.bpData.low,
          'pulse': this.data.bpData.pulse || '',
          'recorded_at': fullTime,
          'source': 'ocr'
        },
        success: (res) => {
          try {
            const data = JSON.parse(res.data);
            if (res.statusCode === 201) onSuccess(data);
            else { wx.hideLoading(); wx.showToast({ title: '保存失败', icon: 'none' }); }
          } catch (e) { wx.hideLoading(); wx.showToast({ title: '解析失败', icon: 'none' }); }
        },
        fail: () => { wx.hideLoading(); wx.showToast({ title: '网络错误', icon: 'none' }); }
      });
    } else {
      wx.request({
        url: url,
        method: 'POST',
        header: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        data: {
          membership_id: parseInt(membershipId),
          systolic: parseInt(this.data.bpData.high),
          diastolic: parseInt(this.data.bpData.low),
          pulse: this.data.bpData.pulse ? parseInt(this.data.bpData.pulse) : null,
          recorded_at: fullTime,
          source: 'manual'
        },
        success: (res: any) => {
          if (res.statusCode === 201) onSuccess(res.data);
          else { wx.hideLoading(); wx.showToast({ title: '保存失败', icon: 'none' }); }
        },
        fail: () => { wx.hideLoading(); wx.showToast({ title: '请求超时', icon: 'none' }); }
      });
    }
  }
})
