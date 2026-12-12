import type {
  DesktopEventArgs,
  DesktopEventChannel,
  DesktopInvokeArgs,
  DesktopInvokeChannel,
  DesktopInvokeResult,
  DesktopSendArgs,
  DesktopSendChannel,
} from "@punchpress/desktop-ipc";
import {
  type IpcMainEvent,
  type IpcMainInvokeEvent,
  ipcMain,
  type WebContents,
} from "electron";

export const handleDesktopInvoke = <Channel extends DesktopInvokeChannel>(
  channel: Channel,
  handler: (
    event: IpcMainInvokeEvent,
    ...args: DesktopInvokeArgs<Channel>
  ) => DesktopInvokeResult<Channel> | Promise<DesktopInvokeResult<Channel>>
) => {
  ipcMain.handle(channel, (event, ...args) =>
    handler(event, ...(args as DesktopInvokeArgs<Channel>))
  );
};

export const onDesktopSend = <Channel extends DesktopSendChannel>(
  channel: Channel,
  listener: (event: IpcMainEvent, ...args: DesktopSendArgs<Channel>) => void
) => {
  ipcMain.on(channel, (event, ...args) => {
    listener(event, ...(args as DesktopSendArgs<Channel>));
  });
};

export const sendDesktopEvent = <Channel extends DesktopEventChannel>(
  webContents: WebContents,
  channel: Channel,
  ...args: DesktopEventArgs<Channel>
) => {
  webContents.send(channel, ...args);
};
