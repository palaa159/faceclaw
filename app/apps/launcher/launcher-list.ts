import { type GrayImage, type UiFont } from "../../graphics/image";
import { truncateText } from "../../graphics/textwrap";
import { getDefaultSmallFont } from "../../graphics/ui-fonts";
import { directionalFallback, isWatchInput, type InputEvent } from "../../ui/gestures";
import { iconGridIconSize } from "../../ui/icon-grid";
import { type LayerContext } from "../../ui/layers";
import { drawSubmenuIndicator } from "../../ui/menu";
import { Menu, type MenuBox, type MenuDrawArgs } from "../../ui/menu-core";
import { CUT_OUT, INK, SIGN_RADIUS, TILE_GAP } from "../../ui/theme/wayfinding";

/** What an app is doing right now, as its launcher row shows it. */
export type LauncherAppState = "waiting" | "open" | null;

/** One row of the list: a destination's pictogram, name, and live state. */
export type LauncherListRow = {
  /** Stable identity across reorders, so the selection stays on the same destination. */
  key: string;
  label: string;
  /** Rendered at launcherListTileSize(); long-lived (a memoized render), as Menu draws defer it. */
  icon: GrayImage | null;
  state: LauncherAppState;
  /** A folder: how many apps it holds. The row then ends in a chevron. */
  count?: number;
};

export type LauncherListOptions<T> = {
  /** The rows to show, fetched fresh at every paint and input. */
  items: () => readonly T[];
  describe: (item: T) => LauncherListRow;
  /** Open a row. */
  onActivate: (item: T, ctx: LayerContext) => void | Promise<void>;
  /** Back out one level (a double tap, or the watch's left swipe). */
  onBack: (ctx: LayerContext) => void;
  /** A heading over the rows (an open folder's name), or null for none. */
  heading?: () => string | null;
};

/** The pictogram tile, as a share of the grid's icon size, so it follows the paired glasses as the grid's does. */
const LIST_TILE_SCALE = 0.625;
/** Room left of the tile for the menu's edge-locked selection arrow (SELECTION_MARKER). */
const ROW_PAD_LEFT = 14;
/** Room right of the state, clear of the scrollbar. */
const ROW_PAD_RIGHT = 8;
/** Space above and below the taller of the tile and the text line. */
const ROW_PAD_Y = 5;
/** Gap between the name and the state at the row's right end. */
const STATE_GAP = 8;
/** Space the chevron takes at a folder row's right end (drawSubmenuIndicator's arrow and inset). */
const CHEVRON_WIDTH = 14;
/** Keep in sync with SESSION_WAITING_LABEL (apps/terminal/session-list.ts): one word for a prompt waiting on you. */
export const LAUNCHER_WAITING_LABEL = "Waiting";
export const LAUNCHER_OPEN_LABEL = "Open";
const TAG_PADDING_X = 4;
/** The heading's line and the gap under it. */
const HEADING_GAP = 6;
const SCROLLBAR_INSET = 4;

/** Side of a row's pictogram tile; render row icons at this size. */
export function launcherListTileSize(): number {
  return Math.round(iconGridIconSize() * LIST_TILE_SCALE);
}

/** Pitch of a list row in `font`. */
export function launcherListRowHeight(font: UiFont): number {
  return Math.max(launcherListTileSize(), font.lineHeight) + 2 * ROW_PAD_Y;
}

/**
 * The launcher's list layout: one row per destination, a pictogram tile, the
 * name, and its live state at the right (a lit "Waiting" tag when the app
 * needs you, "Open" when it has a window, a folder's app count and chevron).
 *
 * Built for the glasses' temple touchpads and nothing else: a swipe moves one
 * row, a tap opens it, a double tap backs out. There is no second level of
 * selection as in the grid, so any app is one tap from where the cursor is.
 * The watch's four-way swipes fall back to the same (up/down move, right
 * opens, left backs out).
 *
 * Like IconGrid it is independent of the Layer stack: the host paints it
 * into a box and forwards input. The selection follows a row's key, so a
 * reorder (most-used first) never moves it to a different destination.
 */
export class LauncherList<T> {
  private selectedKey: string | null = null;
  private readonly menu: Menu<T>;

  constructor(private readonly options: LauncherListOptions<T>) {
    this.menu = new Menu<T>({
      getHeight: () => launcherListRowHeight(getDefaultSmallFont()),
      draw: (args) => this.drawRow(args),
    });
  }

  /** The row the selection is on. */
  get selectedItem(): T | null {
    this.sync();
    return this.menu.selectedItem;
  }

  /** Put the selection on the row with `key`, or on the first row for null (or a key not shown). */
  select(key: string | null): void {
    this.selectedKey = key;
    this.sync();
  }

  paint(image: GrayImage, box: MenuBox, focused: boolean): void {
    this.sync();
    const font = getDefaultSmallFont();
    const heading = this.options.heading?.() ?? null;
    let rows = box;
    if (heading !== null) {
      const top = box.y + (box.padTop ?? 0);
      const x = box.x + ROW_PAD_LEFT;
      image.drawText(font, x, top, truncateText(font, heading, box.width - ROW_PAD_LEFT - ROW_PAD_RIGHT), INK.past);
      const lineY = top + font.lineHeight + HEADING_GAP / 2;
      image.fillRect(x, lineY, box.width - ROW_PAD_LEFT - ROW_PAD_RIGHT, 1, INK.rule);
      const used = lineY + HEADING_GAP / 2 - box.y;
      rows = { ...box, y: box.y + used, height: Math.max(1, box.height - used), padTop: 0 };
    }
    this.menu.paint(image, rows, focused);
    this.menu.drawScrollbar(image, rows.x + rows.width - SCROLLBAR_INSET, rows.y, rows.height);
  }

  async handleInput(event: InputEvent, ctx: LayerContext): Promise<void> {
    const input = isWatchInput(event) ? directionalFallback(event) : event;
    this.sync();
    switch (input.type) {
      case "scroll-up":
      case "scroll-down":
        this.menu.moveSelection(input.type === "scroll-up" ? -1 : 1);
        this.remember();
        return;
      case "click":
        await this.activate(ctx);
        return;
      case "double-click":
        this.options.onBack(ctx);
        return;
      default:
        return;
    }
  }

  /** A touch on the phone's mirror opens the row under it. */
  async hitTest(_x: number, y: number, ctx: LayerContext): Promise<boolean> {
    this.sync();
    const index = this.menu.indexAt(y);
    if (index === null) return false;
    this.menu.select(index);
    this.remember();
    await this.activate(ctx);
    return true;
  }

  private async activate(ctx: LayerContext): Promise<void> {
    const item = this.menu.selectedItem;
    if (item !== null) await this.options.onActivate(item, ctx);
  }

  /** Refresh the rows, keeping the selection on the same key. */
  private sync(): void {
    const items = this.options.items();
    const index = this.selectedKey === null ? -1
      : items.findIndex((item) => this.options.describe(item).key === this.selectedKey);
    this.menu.setItems(items, index >= 0 ? index : 0);
    this.remember();
  }

  private remember(): void {
    const item = this.menu.selectedItem;
    this.selectedKey = item === null ? null : this.options.describe(item).key;
  }

  private drawRow({ image, item, x, y, width, height, selected, focused }: MenuDrawArgs<T>): void {
    const font = getDefaultSmallFont();
    const row = this.options.describe(item);
    const value = selected && focused ? INK.primary : INK.text;
    const tile = launcherListTileSize();
    const tileX = x + ROW_PAD_LEFT;
    if (row.icon) {
      image.drawImage(row.icon, tileX + ((tile - row.icon.width) >> 1), y + ((height - row.icon.height) >> 1));
    }
    const textY = y + ((height - font.lineHeight) >> 1);
    const labelX = tileX + tile + TILE_GAP;
    let right = x + width - ROW_PAD_RIGHT;
    if (row.count !== undefined) {
      drawSubmenuIndicator(image, font, x, y, width - ROW_PAD_RIGHT, height, value);
      right -= CHEVRON_WIDTH;
    }
    right = this.drawState(image, font, row, right, textY);
    image.drawText(font, labelX, textY, truncateText(font, row.label, Math.max(0, right - STATE_GAP - labelX)), value);
  }

  /** Draw the state ending at `right`; returns where it starts (or `right` + the gap, when there is none). */
  private drawState(image: GrayImage, font: UiFont, row: LauncherListRow, right: number, textY: number): number {
    if (row.state === "waiting") {
      const tagWidth = font.measureText(LAUNCHER_WAITING_LABEL) + 2 * TAG_PADDING_X;
      const tagX = right - tagWidth;
      image.fillRoundedRect(tagX, textY, tagWidth, font.lineHeight, INK.band, SIGN_RADIUS);
      image.drawText(font, tagX + TAG_PADDING_X, textY, LAUNCHER_WAITING_LABEL, CUT_OUT);
      return tagX;
    }
    const text = row.state === "open" ? LAUNCHER_OPEN_LABEL : row.count !== undefined ? String(row.count) : null;
    if (text === null) return right + STATE_GAP;
    const textX = right - font.measureText(text);
    image.drawText(font, textX, textY, text, INK.past);
    return textX;
  }
}
