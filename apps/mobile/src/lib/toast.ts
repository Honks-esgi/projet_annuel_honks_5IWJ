import { createRef } from 'react';

export type ToastType = 'success' | 'error' | 'info';

export type ToastMessage = {
  id: string;
  type: ToastType;
  message: string;
};

type ToastHandler = {
  show: (type: ToastType, message: string) => void;
};

export const toastRef = createRef<ToastHandler>() as React.MutableRefObject<ToastHandler | null>;

export function showToast(type: ToastType, message: string) {
  toastRef.current?.show(type, message);
}
