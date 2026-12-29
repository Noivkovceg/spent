package com.anotherwhy.zero.bridge

import com.anotherwhy.zero.boards.BoardStore
import com.anotherwhy.zero.boards.BoardWidget
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray

/** The app's one way to the widgets about plans and the budget, and to the tasks ticked there (src/data/boards.ts is the only caller). */
class BoardsModule(context: ReactApplicationContext) : NativeBoardsSpec(context) {

  override fun write(part: String, json: String) {
    val app = reactApplicationContext.applicationContext
    if (BoardStore.write(app, part, json)) BoardWidget.redraw(app, if (part == BoardStore.BUDGET) BoardWidget.BUDGET else BoardWidget.PLAN)
  }

  override fun readTicks(): String = BoardStore.ticks(reactApplicationContext).toString()

  override fun removeTicks(ids: ReadableArray) =
      BoardStore.removeTicks(
          reactApplicationContext.applicationContext,
          (0 until ids.size()).mapNotNull { ids.getString(it) }.toSet(),
      )
}
