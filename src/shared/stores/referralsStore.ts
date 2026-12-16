import { makeAutoObservable, runInAction } from "mobx";
import type { ReferralPendingDto, ReferralRewardDto } from "@shared/api/models";
import { leroyApi } from "@shared/api/leroyApi";
import { getAuthToken } from "@shared/api/client";

interface ReferralRewardsState {
  items: ReferralRewardDto[];
  nextCursor: string | null;
  hasMore: boolean;
}

class ReferralsStore {
  code = "";
  botLink = "";
  webLink = "";
  stats = { invited: 0, purchased: 0, earnedTotal: 0, pendingHold: 0 };
  pending: ReferralPendingDto | null = null;
  rewards: ReferralRewardsState = {
    items: [],
    nextCursor: null,
    hasMore: false,
  };
  loading = false;
  rewardsLoading = false;
  error = "";

  constructor() {
    makeAutoObservable(this);
  }

  private get available(): boolean {
    return !!getAuthToken();
  }

  async load(force = false): Promise<void> {
    if (!this.available) return;
    if (this.loading) return;
    if (this.code && !force) return;
    this.loading = true;
    this.error = "";
    try {
      const data = await leroyApi.getMyReferrals();
      runInAction(() => {
        this.code = data.code;
        this.botLink = data.botLink;
        this.webLink = data.webLink;
        this.stats = data.stats;
      });
    } catch (e) {
      runInAction(() => {
        this.error = e instanceof Error ? e.message : "";
      });
    } finally {
      runInAction(() => {
        this.loading = false;
      });
    }
  }

  async loadPending(): Promise<ReferralPendingDto | null> {
    if (!this.available) return null;
    try {
      const data = await leroyApi.getReferralPending();
      runInAction(() => {
        this.pending = data;
      });
      return data;
    } catch {
      return null;
    }
  }

  async loadRewards(cursor?: string): Promise<void> {
    if (!this.available) return;
    if (this.rewardsLoading) return;
    this.rewardsLoading = true;
    try {
      const page = await leroyApi.getReferralRewards(cursor);
      runInAction(() => {
        if (cursor) {
          this.rewards.items = [...this.rewards.items, ...page.items];
        } else {
          this.rewards.items = page.items;
        }
        this.rewards.nextCursor = page.nextCursor;
        this.rewards.hasMore = page.hasMore;
      });
    } catch {
      // История не критична — страница работает и без неё.
    } finally {
      runInAction(() => {
        this.rewardsLoading = false;
      });
    }
  }

  async applyCode(code: string): Promise<{ ok: boolean; message: string }> {
    try {
      const res = await leroyApi.applyReferralCode(code.trim());
      return {
        ok: true,
        message: res.referrerName
          ? `Бонус от ${res.referrerName} активируется после первого заказа`
          : "Бонус активируется после первого заказа",
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (/уже привязан/i.test(msg)) {
        return { ok: false, message: "Вы уже привязаны к пригласившему" };
      }
      if (/не найден/i.test(msg)) {
        return { ok: false, message: "Код не найден" };
      }
      if (/самого себя/i.test(msg)) {
        return { ok: false, message: "Нельзя использовать свой код" };
      }
      if (/первого заказа/i.test(msg)) {
        return { ok: false, message: "Привязка возможна только до первого заказа" };
      }
      return { ok: false, message: msg || "Не удалось применить код" };
    }
  }
}

export const referralsStore = new ReferralsStore();
