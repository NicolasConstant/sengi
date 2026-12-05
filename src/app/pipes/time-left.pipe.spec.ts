import { TimeLeftPipe } from './time-left.pipe';

describe.skip('TimeLeftPipe', () => {
  it('create an instance', () => {
    const pipe = new TimeLeftPipe(null);
    expect(pipe).toBeTruthy();
  });
});
