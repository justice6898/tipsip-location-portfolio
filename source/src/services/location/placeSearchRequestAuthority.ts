import type { AppLocale } from "@/localization/core";

export type PlaceSearchRequestToken = Readonly<{
  generation: number;
  queryIdentity: string;
  accountId: string;
  locale: AppLocale;
}>;

/** Owns acceptance of async Place-search callbacks for one mounted editor. */
export class PlaceSearchRequestAuthority {
  private active = true;
  private generation = 0;

  constructor(
    private accountId: string,
    private locale: AppLocale,
  ) {}

  setScope(accountId: string, locale: AppLocale): void {
    if (accountId === this.accountId && locale === this.locale) return;
    this.accountId = accountId;
    this.locale = locale;
    this.generation += 1;
  }

  begin(queryIdentity: string): PlaceSearchRequestToken {
    this.generation += 1;
    return {
      generation: this.generation,
      queryIdentity,
      accountId: this.accountId,
      locale: this.locale,
    };
  }

  invalidate(): void {
    this.generation += 1;
  }

  close(): void {
    this.active = false;
    this.generation += 1;
  }

  isCurrent(token: PlaceSearchRequestToken): boolean {
    return this.active
      && token.generation === this.generation
      && token.accountId === this.accountId
      && token.locale === this.locale;
  }
}
