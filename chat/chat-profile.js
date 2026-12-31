// 獨立聊天室個人檔案、關係與隱私設定：負責玩家資料、五人關係公開度、群組設定與存檔讀寫。
window.MaydayChatProfile = (function () {
  function create(deps) {
    const PROFILE_STORAGE_KEY = deps.profileStorageKey || 'mayday_sim_chat_profile_v1';
    const MEMBERS = deps.members;
    const MEMBER_IDS = deps.memberIds;
    const GROUP_ROOM_ID = deps.groupRoomId;
    const initiative = deps.initiative;
    const storage = deps.storage;
    const getPlayerProfile = deps.getPlayerProfile;

    const DEFAULT_RELATION_STATUS = '好朋友';
    const RELATION_PRESETS = ['好朋友', '損友', '曖昧中', '交往中'];

    function isPresetRelation(val) {
      return RELATION_PRESETS.indexOf(String(val || '').trim()) >= 0;
    }

    function isAboveFriendsRelation(val, isCustomOpen) {
      if (isCustomOpen) return true;
      const s = String(val || '').trim() || DEFAULT_RELATION_STATUS;
      return s !== '好朋友' && s !== '損友';
    }
    const PROFILE_PRIVACY_FIELDS = [
      { key: 'age', label: '年齡' },
      { key: 'birthday', label: '生日' },
      { key: 'job', label: '職業' },
      { key: 'bio', label: '簡短自介' }
    ];
    const BAND_QUICK_PRESETS = [
      { key: 'friends', label: '各自好朋友' },
      { key: 'chase_public', label: '五人公開追你' },
      { key: 'chase_secret', label: '五人各自偷追' },
      { key: 'all_public', label: '全員關係公開' },
      { key: 'all_secret', label: '全員關係保密' }
    ];

    function defaultMemberRelation() {
      return { remark: '', nickname: '', relation: DEFAULT_RELATION_STATUS, note: '', visibility: 'public', knownBy: [], avatar: '' };
    }

    function defaultProfilePrivacy() {
      return { age: ['all'], birthday: ['all'], job: ['all'], bio: ['all'] };
    }

    function normalizePrivacyList(raw) {
      if (!Array.isArray(raw)) return ['all'];
      if (raw.length === 0) return [];
      if (raw.indexOf('all') >= 0) return ['all'];
      const valid = raw.filter(function (id) { return Boolean(MEMBERS[id]); });
      const unique = [];
      valid.forEach(function (id) { if (unique.indexOf(id) < 0) unique.push(id); });
      if (unique.length >= Object.keys(MEMBERS).length) return ['all'];
      return unique;
    }

    function normalizeRelVisibility(rawVis) {
      if (rawVis === 'public' || rawVis === 'custom' || rawVis === 'secret') return rawVis;
      return 'public';
    }

    function normalizeRelKnownBy(rawList, ownerId) {
      if (!Array.isArray(rawList)) return [];
      const out = [];
      rawList.forEach(function (id) {
        if (id && id !== ownerId && MEMBERS[id] && out.indexOf(id) < 0) out.push(id);
      });
      return out;
    }

    function getProfilePrivacyList(fieldKey) {
      const p = getPlayerProfile() && getPlayerProfile().privacy;
      if (!p || !Object.prototype.hasOwnProperty.call(p, fieldKey)) return ['all'];
      return normalizePrivacyList(p[fieldKey]);
    }

    function canMemberSeeProfileField(fieldKey, charId) {
      const list = getProfilePrivacyList(fieldKey);
      if (list.indexOf('all') >= 0) return true;
      return list.indexOf(charId) >= 0;
    }

    function canGroupSeeProfileField(fieldKey) {
      const list = getProfilePrivacyList(fieldKey);
      return list.indexOf('all') >= 0;
    }

    function doesOtherMemberKnowRelation(ownerId, viewerId) {
      if (!ownerId || !viewerId) return false;
      if (ownerId === viewerId) return true;
      const rel = getPlayerProfile() && getPlayerProfile().relations && getPlayerProfile().relations[ownerId];
      if (!rel) return false;
      const status = String(rel.relation || '').trim() || DEFAULT_RELATION_STATUS;
      if (!isAboveFriendsRelation(status, false)) return true;
      const vis = normalizeRelVisibility(rel.visibility);
      if (vis === 'public') return true;
      if (vis === 'custom') return normalizeRelKnownBy(rel.knownBy, ownerId).indexOf(viewerId) >= 0;
      return false;
    }

    function formatRelationVisibilityForPrompt(ownerId, rel) {
      const status = String((rel && rel.relation) || '').trim() || DEFAULT_RELATION_STATUS;
      if (!isAboveFriendsRelation(status, false)) return '';
      const vis = normalizeRelVisibility(rel && rel.visibility);
      if (vis === 'public') return '全員知情';
      if (vis === 'custom') {
        const known = normalizeRelKnownBy(rel && rel.knownBy, ownerId);
        if (!known.length) return '僅當事人知情，其他團員不知情';
        const names = known.map(function (id) { return (MEMBERS[id] && MEMBERS[id].name) || id; });
        return '僅' + names.join('、') + '知情，其餘團員不知情';
      }
      return '僅當事人知情，其他團員不知情';
    }

    function defaultGroupSetting() {
      return { name: '', avatar: '', note: '' };
    }

    function defaultPlayerProfile() {
      return {
        name: '',
        age: '',
        birthday: '',
        job: '',
        bio: '',
        avatar: '',
        cover: '',
        privacy: defaultProfilePrivacy(),
        _updatedAt: 0,
        relations: {
          char_ashin: defaultMemberRelation(),
          char_monster: defaultMemberRelation(),
          char_stone: defaultMemberRelation(),
          char_masa: defaultMemberRelation(),
          char_ming: defaultMemberRelation()
        },
        groups: {
          group_mayday: defaultGroupSetting()
        },
        proactivePrefs: initiative.defaultConfig(),
        naturalReplyPace: false,
        realWorldSync: true
      };
    }

    function getProactiveConfig() {
      if (!getPlayerProfile().proactivePrefs || typeof getPlayerProfile().proactivePrefs !== 'object') {
        getPlayerProfile().proactivePrefs = initiative.defaultConfig();
      }
      return getPlayerProfile().proactivePrefs;
    }

    function getMemberProactivePrefs(charId) {
      const cfg = getProactiveConfig();
      if (!cfg.members || typeof cfg.members !== 'object') cfg.members = {};
      if (!cfg.members[charId]) cfg.members[charId] = initiative.defaultMemberPrefs(charId);
      return cfg.members[charId];
    }

    function proactivePrefsSummary(charId) {
      const cfg = getProactiveConfig();
      const prefs = getMemberProactivePrefs(charId);
      const lvl = initiative.LEVELS.find(l => l.key === prefs.level) || initiative.LEVELS[0];
      if (prefs.level === 'off') return '已關閉';
      const freq = initiative.FREQUENCIES.find(f => f.key === cfg.frequency) || initiative.FREQUENCIES[1];
      const head = prefs.level === 'follow' ? ('跟隨設定（' + freq.label + '）') : lvl.label;
      const timeNames = (prefs.times || []).map(k => {
        const win = initiative.TIME_WINDOWS.find(t => t.key === k);
        return win ? win.label : '';
      }).filter(Boolean);
      return head + (timeNames.length ? ' · ' + timeNames.join('／') : ' · 不限時段');
    }

    function getGroupSettings(roomId) {
      if (!getPlayerProfile().groups || typeof getPlayerProfile().groups !== 'object') {
        getPlayerProfile().groups = {};
      }
      if (!getPlayerProfile().groups[roomId]) {
        getPlayerProfile().groups[roomId] = defaultGroupSetting();
      }
      return getPlayerProfile().groups[roomId];
    }

    function groupDisplayTitle(room) {
      const gs = getGroupSettings(room.id);
      if (gs && gs.name && gs.name.trim()) return gs.name.trim();
      return room.title || room.id;
    }

    function loadPlayerProfile() {
      const base = defaultPlayerProfile();
      try {
        if (!window.localStorage) return base;
        const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
        if (!raw) return base;
        const saved = JSON.parse(raw);
        if (!saved || typeof saved !== 'object') return base;
        base.name = typeof saved.name === 'string' ? saved.name : '';
        base.age = typeof saved.age === 'string' ? saved.age : '';
        base.birthday = typeof saved.birthday === 'string' ? saved.birthday : '';
        base.job = typeof saved.job === 'string' ? saved.job : '';
        base.bio = typeof saved.bio === 'string' ? saved.bio : '';
        base.avatar = typeof saved.avatar === 'string' ? saved.avatar : '';
        base.cover = typeof saved.cover === 'string' ? saved.cover : '';
        if (saved.privacy && typeof saved.privacy === 'object') {
          PROFILE_PRIVACY_FIELDS.forEach(function (f) {
            if (Object.prototype.hasOwnProperty.call(saved.privacy, f.key)) {
              base.privacy[f.key] = normalizePrivacyList(saved.privacy[f.key]);
            }
          });
        }
        base._updatedAt = Number(saved._updatedAt) || 0;
        if (saved.relations && typeof saved.relations === 'object') {
          Object.keys(base.relations).forEach(function (id) {
            const r = saved.relations[id];
            if (r && typeof r === 'object') {
              base.relations[id] = {
                remark: typeof r.remark === 'string' ? r.remark : '',
                nickname: typeof r.nickname === 'string' ? r.nickname : '',
                relation: typeof r.relation === 'string' && r.relation.trim() ? r.relation : DEFAULT_RELATION_STATUS,
                note: typeof r.note === 'string' ? r.note : '',
                visibility: normalizeRelVisibility(r.visibility),
                knownBy: normalizeRelKnownBy(r.knownBy, id),
                avatar: typeof r.avatar === 'string' ? r.avatar : ''
              };
            }
          });
        }
        if (saved.groups && typeof saved.groups === 'object') {
          Object.keys(saved.groups).forEach(function (gid) {
            const g = saved.groups[gid];
            if (g && typeof g === 'object') {
              base.groups[gid] = {
                name: typeof g.name === 'string' ? g.name : '',
                avatar: typeof g.avatar === 'string' ? g.avatar : '',
                note: typeof g.note === 'string' ? g.note : ''
              };
            }
          });
        }
        if (saved.proactivePrefs && typeof saved.proactivePrefs === 'object') {
          base.proactivePrefs = initiative.normalizeConfig(saved.proactivePrefs);
        }
        base.naturalReplyPace = !!saved.naturalReplyPace;
        base.realWorldSync = saved.realWorldSync !== false;
        return base;
      } catch (e) {
        return base;
      }
    }

    let profileSyncTimer = null;

    function savePlayerProfile(syncToMain) {
      if (syncToMain) getPlayerProfile()._updatedAt = Date.now();
      if (!deps.savePart(PROFILE_STORAGE_KEY, getPlayerProfile())) return false;
      if (syncToMain && typeof storage.writeDefaultPlayerCard === 'function') {
        clearTimeout(profileSyncTimer);
        const original = getPlayerProfile();
        profileSyncTimer = setTimeout(function () {
          if (deps.chatPaused() || original !== getPlayerProfile()) return;
          storage.writeDefaultPlayerCard({
            name: getPlayerProfile().name,
            age: getPlayerProfile().age,
            role: getPlayerProfile().job,
            bio: getPlayerProfile().bio,
            avatar: getPlayerProfile().avatar,
            _updatedAt: getPlayerProfile()._updatedAt
          });
        }, 280);
      }
    }

    return {
      DEFAULT_RELATION_STATUS,
      RELATION_PRESETS,
      PROFILE_PRIVACY_FIELDS,
      BAND_QUICK_PRESETS,
      isPresetRelation,
      isAboveFriendsRelation,
      defaultMemberRelation,
      defaultProfilePrivacy,
      normalizePrivacyList,
      normalizeRelVisibility,
      normalizeRelKnownBy,
      getProfilePrivacyList,
      canMemberSeeProfileField,
      canGroupSeeProfileField,
      doesOtherMemberKnowRelation,
      formatRelationVisibilityForPrompt,
      defaultGroupSetting,
      defaultPlayerProfile,
      getProactiveConfig,
      getMemberProactivePrefs,
      proactivePrefsSummary,
      getGroupSettings,
      groupDisplayTitle,
      loadPlayerProfile,
      savePlayerProfile
    };
  }

  return { create };
})();
