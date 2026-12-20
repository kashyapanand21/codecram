// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Dropzone from '@/components/Dropzone';
import * as entries from '@/lib/entries';
import type { LoadedSource } from '@/lib/types';

vi.mock('@/lib/entries', () => ({
  canPickDirectory: vi.fn(() => false), pickDirectory: vi.fn(), fromFileList: vi.fn(), fromDataTransferItems: vi.fn(),
}));
const source: LoadedSource = { name: 'app', entries: [{ path: 'app/a.ts', size: 1 }], unreadable: [] };
const setup = () => {
  const onLoad = vi.fn();
  const onError = vi.fn();
  render(<Dropzone onLoad={onLoad} onError={onError} />);
  return { onLoad, onError, button: screen.getByRole('button'), input: screen.getByTestId('folder-input') as HTMLInputElement };
};

describe('Dropzone', () => {
  beforeEach(() => { vi.clearAllMocks(); vi.mocked(entries.canPickDirectory).mockReturnValue(false); });
  afterEach(cleanup);

  it('opens the hidden input once per click, and from the keyboard', async () => {
    const { button, input } = setup();
    const click = vi.spyOn(input, 'click');
    await userEvent.click(button);
    expect(click).toHaveBeenCalledTimes(1);
    button.focus();
    await userEvent.keyboard('{Enter}');
    expect(click).toHaveBeenCalledTimes(2);
  });

  it('prefers the modern picker, and does nothing if it is closed', async () => {
    vi.mocked(entries.canPickDirectory).mockReturnValue(true);
    vi.mocked(entries.pickDirectory).mockResolvedValueOnce(null).mockResolvedValueOnce(source);
    const { button, onLoad, onError } = setup();
    await userEvent.click(button);
    expect(onLoad).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    await userEvent.click(button);
    expect(onLoad).toHaveBeenCalledWith(source);
  });

  it('loads a folder chosen through the input', async () => {
    vi.mocked(entries.fromFileList).mockReturnValue(source);
    const { input, onLoad } = setup();
    fireEvent.change(input, { target: { files: [new File(['x'], 'a.ts')] } });
    await waitFor(() => expect(onLoad).toHaveBeenCalledWith(source));
  });

  it('shows progress during a drop, then recovers', async () => {
    let finish!: (s: LoadedSource) => void;
    vi.mocked(entries.fromDataTransferItems).mockReturnValue(new Promise<LoadedSource>((r) => { finish = r; }));
    const { button, onLoad } = setup();
    fireEvent.drop(button, { dataTransfer: { items: [{}] } });
    expect(await screen.findByText('Reading the folder…')).toBeInTheDocument();
    finish(source);
    expect(await screen.findByText('Drop a folder here')).toBeInTheDocument();
    expect(onLoad).toHaveBeenCalledWith(source);
  });

  it('never gets stuck on "Reading" when a drop fails', async () => {
    vi.mocked(entries.fromDataTransferItems).mockRejectedValue(new Error('denied'));
    const { button, onError } = setup();
    fireEvent.drop(button, { dataTransfer: { items: [{}] } });
    await waitFor(() => expect(onError).toHaveBeenCalledWith(expect.stringContaining('denied')));
    expect(await screen.findByText('Drop a folder here')).toBeInTheDocument();
  });
});
