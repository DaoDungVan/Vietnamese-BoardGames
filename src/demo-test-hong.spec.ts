// Test cố tình sai: deploy phải dừng và web giữ nguyên.
it('test hỏng thì không được deploy', () => {
  expect(1 + 1).toBe(3);
});
