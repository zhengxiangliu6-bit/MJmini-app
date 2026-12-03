// pages/family_management/family_management.ts
const app = getApp<IAppOption>();

Page({
  data: {
    // 从全局数据中获取状态栏高度
    statusBarHeight: app.globalData.statusBarHeight,
    canAddMembers: false, // 【新增】控制“添加成员”按钮是否可用

    families: [] as any[],
    currentFamilyIndex: 0,
    currentMembers: [] as any[],

    // 弹窗控制
    showCreateDialog: false,
    showAddDialog: false,
    showAddDialogAnimate: false, // 用于动画
    newFamilyName: '',
    newMemberName: '',
    // 【修改】添加成员弹窗的数据
    newMemberAlias: '',      // 对应模型的 alias
    newMemberRelation: '',   // 对应模型的 relationship (存'CHILD'等key)
    newMemberRelationIndex: 0,
    newMemberForm: {} as any, // 初始化为空对象
    // 【修改】关系选项，与后端 FamilyMembership.Relationship.choices 严格对应
    relationOptions: [
      { key: 'SPOUSE', label: '配偶' },
      { key: 'CHILD', label: '子女' },
      { key: 'PARENT', label: '父母' },
      { key: 'OTHER', label: '其他' },
    ],
    //relationOptionsIndex: 0,
    location: '',

    showDialog: false,
    dialogMode: '', // 'createFamily' or 'addMember'
    isOwner: false, // 【新增】标记当前用户是否是当前家庭的所有者
    // [新增] 专门为底部面板添加动画控制
    showAddMemberSheet: false,
    // [新增] 用于控制“添加成员”表单确定按钮的状态
    isAddMemberFormValid: false, 
  },
  onLoad() {
  },
  onShow() { 
    this.fetchFamilies(); 
  },
  /**
   * 【修改】根据当前选中的家庭，更新要显示的记录和按钮状态
   */
  updateDisplayedContent() {
    const currentFamily = this.data.families[this.data.currentFamilyIndex];
    if (!currentFamily || !currentFamily.id) {
      this.setData({ currentMembers: [], canAddMembers: false });
      return;
    }

    // 【核心】判断当前是否是“个人空间”
    // 我们通过名字来判断，更可靠的方式是后端返回一个'type'字段
    const isPersonalSpace = currentFamily.name.includes('的个人空间');
    this.setData({
      canAddMembers: !isPersonalSpace // 如果是个人空间，则【不】能添加成员
    });

    this.fetchMembers(); // 获取成员列表
  },

  /**
   * 获取用户的所有家庭
   */
  fetchFamilies(callback?: () => void) {
    const accessToken = wx.getStorageSync('accessToken');
    if (!accessToken) return;
    wx.showLoading({ title: '加载中...' });
    wx.request({
      url: 'https://wxminiprogram.mjjktech.com/api/families/',
      method: 'GET',
      header: { 'Authorization': `Bearer ${accessToken}` },
      success: (res: any) => {
        wx.hideLoading();
        if (res.statusCode === 200) {
          this.setData({ families: res.data.length > 0 ? res.data : [{name: '暂无家庭'}] });
          this.updateCurrentFamilyState(); // 【新增】调用状态更新函数
          // 获取到家庭列表后，默认加载第一个家庭的成员
          this.fetchMembers();
          callback?.();
        }
      }
    });
  },
  
  /**
   * 根据当前选中的家庭，获取成员列表
   */
  fetchMembers() {
    const currentFamily = this.data.families[this.data.currentFamilyIndex];
    if (!currentFamily || !currentFamily.id) {
      this.setData({ currentMembers: [] });
      return;
    }
    const accessToken = wx.getStorageSync('accessToken');
    wx.request({
      url: `https://wxminiprogram.mjjktech.com/api/families/${currentFamily.id}/members/`,
      method: 'GET',
      header: { 'Authorization': `Bearer ${accessToken}` },
      success: (res: any) => {
        if (res.statusCode === 200) {
          this.setData({ currentMembers: res.data });
        }
      }
    });
  },

   /**
   * 【新增】一个统一的函数，用于更新当前家庭的状态（isOwner和成员列表）
   */
  updateCurrentFamilyState() {
    const currentFamily = this.data.families[this.data.currentFamilyIndex];
    if (!currentFamily || !currentFamily.id) { /* ... */ return; }
    
    // 更新 isOwner 状态
    this.setData({ isOwner: currentFamily.is_owner });
    
    // 更新成员列表
    this.fetchMembers();
  },

  onFamilyChange(e: any) {
    this.setData({ currentFamilyIndex: e.detail.value, currentMembers: [] });
    this.updateCurrentFamilyState(); // 【修改】调用状态更新函数
  },

  /**
   * 【新增】处理删除家庭
   */
  handleDeleteFamily() {
    const currentFamily = this.data.families[this.data.currentFamilyIndex];
    if (!currentFamily || !currentFamily.id || !this.data.isOwner) return;

    wx.showModal({
      title: '危险操作',
      content: `确定要删除家庭"${currentFamily.name}"吗？此操作将永久删除该家庭及其所有成员的所有检测记录，且无法恢复！`,
      confirmColor: '#ef4444',
      success: (res) => {
        if (res.confirm) {
          const accessToken = wx.getStorageSync('accessToken');
          wx.showLoading({ title: '删除中...' });
          wx.request({
            url: `https://wxminiprogram.mjjktech.com/api/families/${currentFamily.id}/`,
            method: 'DELETE',
            header: { 'Authorization': `Bearer ${accessToken}` },
            success: (delRes) => {
              wx.hideLoading();
              if (delRes.statusCode === 204) {
                wx.showToast({ title: '删除成功' });
                // 删除成功后，刷新家庭列表
                this.setData({ currentFamilyIndex: 0 }); // 重置索引
                this.fetchFamilies();
              } else {
                wx.showToast({ title: `删除失败: ${delRes.data.error || ''}`, icon: 'none' });
              }
            }
          });
        }
      }
    });
  },
  
  /**
   * 【新增】处理删除成员
   */
  handleDeleteMember(e: any) {
    const memberId = e.currentTarget.dataset.memberid;
    const memberName = e.currentTarget.dataset.membername;
    if (!memberId || !this.data.isOwner) return;

    wx.showModal({
      title: '确认删除',
      content: `确定要将成员"${memberName}"从此家庭中移除吗？该成员的所有检测记录也将被删除。`,
      confirmColor: '#ef4444',
      success: (res) => {
        if (res.confirm) {
          const accessToken = wx.getStorageSync('accessToken');
          wx.showLoading({ title: '正在移除...' });
          wx.request({
            url: `https://wxminiprogram.mjjktech.com/api/members/${memberId}/`, // 调用 member_detail_view
            method: 'DELETE',
            header: { 'Authorization': `Bearer ${accessToken}` },
            success: (delRes) => {
              wx.hideLoading();
              if (delRes.statusCode === 204) {
                wx.showToast({ title: '移除成功' });
                this.fetchMembers(); // 刷新成员列表
              } else {
                wx.showToast({ title: `移除失败: ${delRes.data.error || ''}`, icon: 'none' });
              }
            }
          });
        }
      }
    });
  },

  onFamilyChange(e: any) {
    this.setData({ currentFamilyIndex: e.detail.value, currentMembers: [] });
    this.updateDisplayedContent(); // 【修改】调用主更新函数
  },

  // --- 弹窗控制 ---
  showCreateFamilyDialog() { 
    this.setData({
      dialogMode: 'createFamily', // 设置模式
      showDialog: true,
    });
  },
  showAddMemberDialog() { // 在显示弹窗前，再次检查
    if (!this.data.canAddMembers) {
      wx.showToast({
        title: '个人空间无法添加成员！',
        icon: 'none'
      });
      return;
    }
    this.setData({
      dialogMode: 'addMember',
      // [核心改动] 先设置 showDialog，再延时触发动画
      showDialog: true, 
      // [新增] 初始化时，按钮应为不可用状态
      isAddMemberFormValid: false,
    }, () => {
      // 使用 nextTick 或 setTimeout 确保 DOM 更新后再添加动画 class
      setTimeout(() => {
        this.setData({ showAddMemberSheet: true });
      }, 50);
    });
  },
  hideDialogs() {
    // [核心改动] 隐藏时，先移除动画class，等动画结束后再移除DOM
    this.setData({ showAddMemberSheet: false });
    setTimeout(() => {
      this.setData({
        showDialog: false,
        dialogMode: '',
        newFamilyName: '',
        newMemberForm: {},
        relationOptionsIndex: 0,
      });
    }, 300); // 300ms 对应 CSS 中的动画时长
  },
  doNothing() {},
  onDialogInputChange(e: any) {
    const field = e.currentTarget.dataset.field as string;
    const value = e.detail.value;
    this.setData({
      [field]: value
    });
    this.validateAddMemberForm(); // [调用] 每次输入都进行校验
  },
  onFormInputChange(e: any) {
    const field = e.currentTarget.dataset.field as string;
    this.setData({ [`newMemberForm.${field}`]: e.detail.value });
    this.validateAddMemberForm(); // [调用] 每次输入都进行校验
  },
   // onRelationChange 函数，现在需要更新 newMemberForm
   onRelationChange(e: any) {
    const index = parseInt(e.detail.value, 10);
    this.setData({
      relationOptionsIndex: index,
      'newMemberForm.relationship': this.data.relationOptions[index].key
    });
    this.validateAddMemberForm(); // [调用] 每次输入都进行校验
  },
  onGenderChange(e: any) { 
    this.setData({ 'newMemberForm.gender': e.detail.value }); 
    this.validateAddMemberForm(); // [调用] 每次输入都进行校验
  },
  onDateChange(e: any) { 
    this.setData({ 'newMemberForm.birth_date': e.detail.value }); 
    this.validateAddMemberForm(); // [调用] 每次输入都进行校验
  },
  onRegionChange(e: any) {
    const region = e.detail.value;
    this.setData({
      'newMemberForm.province': region[0], 'newMemberForm.city': region[1],
      'newMemberForm.district': region[2],
      location: region.join(' ')
    });
    this.validateAddMemberForm(); // [调用] 每次输入都进行校验
  },
  /**
   * [新增] 核心校验函数
   */
  validateAddMemberForm() {
    const form = this.data.newMemberForm;
    const isValid = !!form.name && !!form.gender && !!form.relationship && !!form.birth_date && !!form.province;
    
    this.setData({
      isAddMemberFormValid: isValid
    });
  },
  /**
   * 处理创建新家庭
   */
  handleCreateFamily() {
    if (!this.data.newFamilyName) { wx.showToast({ title: '请输入家庭名称', icon: 'none' }); return; }
    const accessToken = wx.getStorageSync('accessToken');
    wx.request({
      url: 'https://wxminiprogram.mjjktech.com/api/families/',
      method: 'POST',
      header: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      data: { name: this.data.newFamilyName },
      success: (res: any) => {
        if (res.statusCode === 201) {
          wx.showToast({ title: '创建成功' });
          this.hideDialogs();
          // 创建成功后，刷新家庭列表，并自动切换到新创建的家庭
          this.fetchFamilies(() => {
            const newFamilyIndex = this.data.families.findIndex(f => f.id === res.data.id);
            if (newFamilyIndex !== -1) {
              this.setData({ currentFamilyIndex: newFamilyIndex });
            }
          });
        } else { wx.showToast({ title: '创建失败', icon: 'none' }); }
      }
    });
  },

  /**
   * 处理添加新成员（虚拟成员）
   */
  handleAddMember() {
    const form = this.data.newMemberForm;
    // 1. 前端校验
    // --- 步骤1: 最终提交时校验 (安全保障) ---
    if (!form.name) { wx.showToast({ title: '请输入成员姓名', icon: 'none' }); return; }
    if (!form.gender) { wx.showToast({ title: '请选择性别', icon: 'none' }); return; }
    if (!form.relationship) { wx.showToast({ title: '请选择关系', icon: 'none' }); return; }
    if (!form.birth_date) { wx.showToast({ title: '请选择出生日期', icon: 'none' }); return; }
    if (!form.province) { wx.showToast({ title: '请选择常住地', icon: 'none' }); return; }

    // 如果所有校验都通过了，才执行下面的提交逻辑

    const currentFamily = this.data.families[this.data.currentFamilyIndex];
    if (!currentFamily || !currentFamily.id) return;
    const accessToken = wx.getStorageSync('accessToken');
    
    wx.showLoading({ title: '正在添加...' });
    
    // 2. 【核心】直接提交整个 newMemberForm 对象
    wx.request({
      url: `https://wxminiprogram.mjjktech.com/api/families/${currentFamily.id}/members/`,
      method: 'POST',
      header: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      data: form,
      success: (res: any) => {
        wx.hideLoading();
        if (res.statusCode === 201) {
          wx.showToast({ title: '添加成功' });
          this.hideDialogs();
          this.fetchMembers(); // 成功后刷新成员列表
        } else {
          wx.showToast({ title: `添加失败: ${res.data.error || ''}`, icon: 'none' });
        }
      },
    });
  },
  /**
   * 【新增】处理点击“邀请”按钮的逻辑
   */
  inviteMember(e: any) {
    const memberId = e.currentTarget.dataset.memberid;
    const accessToken = wx.getStorageSync('accessToken');
    
    wx.showLoading({ title: '生成邀请码...' });
    wx.request({
      url: `https://wxminiprogram.mjjktech.com/api/members/${memberId}/generate-pairing-code/`,
      method: 'POST',
      header: { 'Authorization': `Bearer ${accessToken}` },
      success: (res: any) => {
        wx.hideLoading();
        if (res.statusCode === 200) {
          // 成功获取到配对码，通过 wx.showModal 显示给用户
          wx.showModal({
            title: '邀请成功',
            content: `请让您的家人注册后，在“我的”页面输入以下配对码来关联身份：\n\n${res.data.pairing_code}\n\n（该码24小时内有效）`,
            showCancel: false,
            confirmText: '我记下了'
          });
        } else {
          wx.showToast({ title: `生成失败: ${res.data.error || ''}`, icon: 'none' });
        }
      }
    });
  },
  goToEditMember(e: any) {
    const memberId = e.currentTarget.dataset.memberid;
    wx.navigateTo({
      url: `/pages/edit_member/edit_member?id=${memberId}`
    });
  },

  goBack() { 
    wx.switchTab({
      url: `/pages/my_profile/my_profile`
    });
  }
})