// pages/personal-info/personal-info.ts
import { QQ_MAP_KEY } from '../../utils/config';
const app = getApp<IAppOption>();

Page({
  data: {
    statusBarHeight: app.globalData.statusBarHeight,
    recordId: null as number | null,
    
    // 【新增】用于存储从后端获取的确切身份ID，不再完全依赖缓存
    membershipId: null as number | null,

    formData: {
      openid: '', 
      name: '',
      avatarUrl: '', 
      gender: '',
      birthDate: '',
      phone: '',
      province: '',
      city: '',
      district: '',
      agreedToTerms: false
    },
    isFormValid: false,
    region: [] as string[],
  },

  onLoad(options: any) {
    if (options && options.id) {
      this.setData({ recordId: options.id });
      this.fetchMemberInfoByRecordId();
    }
  },

  fetchMemberInfoByRecordId() {
    const accessToken = wx.getStorageSync('accessToken');
    if (!this.data.recordId || !accessToken) return;

    wx.showLoading({ title: '加载资料...' });
    
    wx.request({
      url: `https://wxminiprogram.mjjktech.com/api/record-details-for-form/${this.data.recordId}/`,
      method: 'GET',
      header: { 'Authorization': `Bearer ${accessToken}` },
      success: (res: any) => {
        wx.hideLoading();
        if (res.statusCode === 200) {
          const memberData = res.data;
          
          // 【核心修改】接收后端传来的 membership_id
          if (memberData.membership_id) {
              this.setData({ membershipId: memberData.membership_id });
          }

          this.setData({
            'formData.name': memberData.name || '',
            'formData.gender': memberData.gender || '',
            'formData.birthDate': memberData.birth_date || '',
            'formData.phone': memberData.phone || '',
            'formData.province': memberData.province || '',
            'formData.city': memberData.city || '',
            'formData.district': memberData.district || '',
            region: memberData.province ? [memberData.province, memberData.city, memberData.district] : []
          });
          this.validateForm();
        } else {
            // 【修改】显示真实错误
            wx.showToast({ title: `加载失败: ${res.data.error || '未知错误'}`, icon: 'none' });
        }
      },
      fail: () => {
          wx.hideLoading();
          wx.showToast({ title: '网络请求失败', icon: 'none' });
      }
    });
  },

  // ... (中间的 handleInputChange 等函数保持不变) ...

  handleInputChange(e: WechatMiniprogram.Input) {
    const { field } = e.currentTarget.dataset;
    const { value } = e.detail;
    this.setData({ [`formData.${field}`]: value });
    this.validateForm();
  },
  handleGenderChange(e: WechatMiniprogram.TouchEvent) {
    const { gender } = e.currentTarget.dataset;
    this.setData({ 'formData.gender': gender });
    this.validateForm();
  },
  handleDateChange(e: WechatMiniprogram.PickerChange) {
    this.setData({ 'formData.birthDate': e.detail.value });
    this.validateForm();
  },
  handleRegionChange(e: WechatMiniprogram.PickerChange) {
    const region = e.detail.value as string[];
    this.setData({
      'formData.province': region[0],
      'formData.city': region[1],
      'formData.district': region[2],
    });
    this.validateForm();
  },
  handleAgreeChange(e: WechatMiniprogram.CheckboxGroupChange) {
    this.setData({ 'formData.agreedToTerms': e.detail.value.length > 0 });
    this.validateForm();
  },
  validateForm() {
    const { name, gender, birthDate, phone, province, agreedToTerms } = this.data.formData;
    const isValid = !!name && !!gender && !!birthDate && !!phone && !!province && agreedToTerms;
    this.setData({ isFormValid: isValid });
  },

  handleSubmit() {
    const { name, gender, birthDate, phone, province, agreedToTerms } = this.data.formData;

    // 校验逻辑保持不变...
    if (!name) return wx.showToast({ title: '请输入姓名', icon: 'none' });
    if (!gender) return wx.showToast({ title: '请选择性别', icon: 'none' });
    if (!birthDate) return wx.showToast({ title: '请选择出生日期', icon: 'none' });
    if (!phone) return wx.showToast({ title: '请输入手机号', icon: 'none' });
    const phoneRegex = /^1[3-9]\d{9}$/;
    if (!phoneRegex.test(phone)) return wx.showToast({ title: '手机号格式不正确', icon: 'none' });
    if (!province) return wx.showToast({ title: '请选择常住地', icon: 'none' });
    if (!agreedToTerms) return wx.showToast({ title: '请阅读并同意用户协议', icon: 'none' });
    
    const accessToken = wx.getStorageSync('accessToken');
    if (!accessToken) {
        wx.showToast({ title: '登录状态失效', icon: 'none' });
        return;
    }

    // 【核心修改】优先使用页面获取到的 membershipId，如果没有（极端情况），才尝试去缓存取
    const finalMembershipId = this.data.membershipId || wx.getStorageSync('currentMembershipId');

    if (!finalMembershipId) {
        wx.showToast({ title: '无法识别用户身份，请重新进入', icon: 'none' });
        return;
    }

    const submitData = {
      ...this.data.formData,
      membership_id: finalMembershipId // 使用确定的 ID
    };

    wx.showLoading({ title: '正在上传...' });
    
    wx.request({
      url: `https://wxminiprogram.mjjktech.com/api/update-info/${this.data.recordId}/`,
      method: 'POST',
      header: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json' 
      },
      data: submitData,
      success: (res: any) => {
          wx.hideLoading();
          if (res.statusCode === 200) {
              wx.showToast({ title: '提交成功!', duration: 1000 });
              setTimeout(() => {
                  wx.redirectTo({
                      url: `/pages/test-results/test-results?id=${this.data.recordId}`
                  });
              }, 1000);
          } else {
              // 【核心修改】展示后端返回的具体错误原因，方便调试！
              const errorMsg = res.data.error || res.data.detail || '提交失败';
              console.error('提交失败详情:', res.data);
              wx.showModal({
                  title: '提交失败',
                  content: errorMsg, // 弹窗显示具体错误
                  showCancel: false
              });
          }
      },
      fail: (err) => {
          wx.hideLoading();
          console.error(err);
          wx.showToast({ title: '网络连接失败', icon: 'none' });
      }
    });
  },

  // ... (反向地理编码部分保持不变) ...
  reverseGeocode(latitude: number, longitude: number) {
    wx.request({
      url: 'https://apis.map.qq.com/ws/geocoder/v1/',
      data: {
        location: `${latitude},${longitude}`,
        key: QQ_MAP_KEY,
        get_poi: 0
      },
      success: (res: any) => {
        wx.hideLoading();
        if (res.data.status === 0) {
          const { province, city, district } = res.data.result.address_component;
          this.setData({
            'formData.province': province,
            'formData.city': city,
            'formData.district': district,
          });
          this.validateForm();
          wx.showToast({ title: '地址已填充', icon: 'success' });
        } else {
          console.error('腾讯地图API返回错误:', res.data);
          wx.showToast({ title: '地址解析失败', icon: 'none' });
        }
      },
      fail: (err) => {
        wx.hideLoading();
        wx.showToast({ title: '网络请求失败', icon: 'none' });
      }
    });
  },
  // ... (getLocation 等保持不变) ...
  getLocation() {
    wx.getSetting({
      success: (res) => {
        if (res.authSetting['scope.userLocation'] === false) {
          this.openConfirm();
        } else {
          this.fetchLocation();
        }
      }
    });
  },
  fetchLocation() {
    wx.showLoading({ title: '正在获取...' });
    wx.getLocation({
      type: 'gcj02',
      success: (res) => {
        const { latitude, longitude } = res;
        this.reverseGeocode(latitude, longitude);
      },
      fail: (err) => {
        wx.hideLoading();
        wx.showToast({ title: '获取位置失败', icon: 'none' });
        console.error(err);
      }
    });
  },
  openConfirm() {
    wx.showModal({
      title: '授权提示',
      content: '需要获取您的地理位置，请确认授权，否则无法自动获取地址',
      success: (res) => {
        if (res.confirm) {
          wx.openSetting({
            success: (settingRes) => {
              if (settingRes.authSetting['scope.userLocation']) {
                this.fetchLocation();
              }
            }
          });
        }
      }
    });
  },
  goBack() {
    wx.switchTab({ url: '/pages/first_page/first_page' });
  },
})