// pages/my_profile/my_profile.ts
const app = getApp<IAppOption>(); // 【核心修复】在文件顶部添加这一行

Page({
  data: {
    // 从全局数据中获取状态栏高度
    statusBarHeight: app.globalData.statusBarHeight,
    userData: null as any | null,
    age: '', // 计算出的年龄
    location: '', // 拼接出的地区
  },
  onShow() {
    // 【核心新增】在这里调用 getTabBar() 并设置高亮
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      // 0 是 "首页" 在 list 数组中的索引
      this.getTabBar().setData({
        selected: 2
      });
    }
    this.fetchUserProfile();
  },
  fetchUserProfile() {
    const accessToken = wx.getStorageSync('accessToken');
    if (!accessToken) { 
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    wx.request({
      url: 'https://wxminiprogram.mjjktech.com/api/profile',
      method: 'GET',
      header: { 'Authorization': `Bearer ${accessToken}` },
      success: (res: any) => {
        if (res.statusCode === 200) {
          const userData = res.data;
          this.setData({
            userData: userData,
            age: this.calculateAge(userData.birth_date),
            location: this.formatLocation(userData)
          });
        }
      }
    });
  },

  /**
   * 【新增】根据出生日期计算年龄
   */
  calculateAge(birthDate: string): string {
    if (!birthDate) return '';
    const birthYear = new Date(birthDate).getFullYear();
    const currentYear = new Date().getFullYear();
    return `${currentYear - birthYear}岁`;
  },
  /**
   * 【新增】格式化地区显示
   */
  formatLocation(userData: any): string {
    if (!userData.province) return '';
    return `${userData.province} ${userData.city} ${userData.district}`;
  },

  /**
   * 【修改】跳转到新的编辑页
   */
  goToEditProfile() {
    wx.navigateTo({ url: '/pages/edit_profile/edit_profile' });
  },
  goBack() {
    wx.switchTab({ url: '/pages/first_page/first_page' });
  },

  goToFamilyManagement() {
    //wx.showToast({ title: '家庭功能开发中', icon: 'none' });
    wx.navigateTo({ url: '/pages/family_management/family_management' });
  },
  goToHistory() {
    wx.navigateTo({
      url: '/pages/history/history'
    });
  },
  logout() {
    // 显示一个确认弹窗，防止用户误触
    wx.showModal({
      title: '提示',
      content: '您确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          // 1. 【核心】调用全局的 logout 方法
          app.logout();
          
          // 2. 跳转回首页
          wx.switchTab({
            url: '/pages/first_page/first_page',
            success: () => {
              // (可选) 跳转成功后可以给一个提示
              wx.showToast({
                title: '已退出登录',
                icon: 'none'
              });
            }
          });
        }
      }
    });
  }
})