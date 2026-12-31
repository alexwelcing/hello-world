// Minimal reactor environment for FTLC 0.5.10. No virtual FS, inherited
// descriptors, environment strings, wall time or process arguments. Runtime
// initialization needs entropy. Simulation draws only use the explicit seed.
export async function instantiate(bytes, onHostCall) {
  const module = bytes instanceof WebAssembly.Module ? bytes : await WebAssembly.compile(bytes);
  let instance;
  const memory = () => instance.exports.memory.buffer;
  function empty(count, size) {
    const view = new DataView(memory());
    view.setUint32(count, 0, true);
    view.setUint32(size, 0, true);
    return 0;
  }
  const allowed = {
    args_sizes_get: empty,
    environ_sizes_get: empty,
    random_get(pointer, size) {
      globalThis.crypto.getRandomValues(new Uint8Array(memory(), pointer, size));
      return 0;
    },
    fd_prestat_get: () => 8, // WASI EBADF, no preopened directories
  };
  const wasi = Object.create(null);
  for (const {module: ns, name, kind} of WebAssembly.Module.imports(module)) {
    if (ns !== 'wasi_snapshot_preview1' || kind !== 'function') throw Error('Unsupported Garden ABI');
    wasi[name] = (...args) => {
      onHostCall?.(name);
      if (!Object.hasOwn(allowed, name)) throw Error('Unexpected Garden host call ' + name);
      return allowed[name](...args);
    };
  }
  instance = new WebAssembly.Instance(module, {wasi_snapshot_preview1: wasi});
  instance.exports._initialize();
  return instance.exports;
}
