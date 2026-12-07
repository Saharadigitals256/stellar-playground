(function () {
      'use strict';

      var NETWORKS = {
        testnet: {
          label: 'Testnet',
          rpc: 'https://soroban-testnet.stellar.org',
          host: 'soroban-testnet.stellar.org',
          passphrase: 'Test SDF Network ; September 2015',
          explorerNet: 'testnet',
          // Well-formed source used only as the simulation origin; read
          // simulations don't spend or sign anything. (Testnet root account.)
          simSource: 'GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7'
        },
        mainnet: {
          label: 'Mainnet',
          rpc: 'https://soroban.stellar.org',
          host: 'soroban.stellar.org',
          passphrase: 'Public Global Stellar Network ; September 2015',
          explorerNet: 'public',
          // Simulation origin only — never signs anything. (Circle's USDC
          // issuer account, a well-known funded mainnet account.)
          simSource: 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN'
        }
      };

      var SEP41 = [
        { name: 'name', desc: 'Full name of the token.', args: [], returns: 'String', kind: 'read' },
        { name: 'symbol', desc: 'Short ticker symbol of the token.', args: [], returns: 'String', kind: 'read' },
        { name: 'decimals', desc: 'Number of decimal places the token uses.', args: [], returns: 'u32', kind: 'read' },
        { name: 'balance', desc: 'Balance of an account or contract, in the token’s smallest unit (7 decimals — 1 token = 10,000,000).', args: [{ name: 'id', type: 'Address', hint: 'Account (G…) or contract (C…) to check' }], returns: 'i128', kind: 'read' },
        { name: 'allowance', desc: 'Amount a spender is still allowed to draw from an owner.', args: [{ name: 'from', type: 'Address' }, { name: 'spender', type: 'Address' }], returns: 'i128', kind: 'read' },
        { name: 'transfer', desc: 'Move tokens from one address to another. Requires auth from the sender.', args: [{ name: 'from', type: 'Address' }, { name: 'to', type: 'Address' }, { name: 'amount', type: 'i128', hint: 'In the token’s smallest unit — 1 token = 10000000' }], returns: '()', kind: 'write' },
        { name: 'transfer_from', desc: 'Move tokens using an allowance. Requires auth from the spender.', args: [{ name: 'spender', type: 'Address' }, { name: 'from', type: 'Address' }, { name: 'to', type: 'Address' }, { name: 'amount', type: 'i128' }], returns: '()', kind: 'write' },
        { name: 'approve', desc: 'Approve a spender to draw up to an amount until an expiration ledger.', args: [{ name: 'from', type: 'Address' }, { name: 'spender', type: 'Address' }, { name: 'amount', type: 'i128' }, { name: 'expiration_ledger', type: 'u32' }], returns: '()', kind: 'write' },
        { name: 'burn', desc: 'Destroy tokens held by an address. Requires its auth.', args: [{ name: 'from', type: 'Address' }, { name: 'amount', type: 'i128' }], returns: '()', kind: 'write' },
        { name: 'burn_from', desc: 'Destroy tokens using an allowance. Requires auth from the spender.', args: [{ name: 'spender', type: 'Address' }, { name: 'from', type: 'Address' }, { name: 'amount', type: 'i128' }], returns: '()', kind: 'write' }
      ];

      var INTERFACES = {
        sac: {
          label: 'SEP-41 token + SAC admin',
          contractName: 'Stellar Asset Contract',
          functions: SEP41.slice(0, 5).concat([
            { name: 'authorized', desc: 'Whether an account is authorized to hold this asset (SAC).', args: [{ name: 'id', type: 'Address' }], returns: 'bool', kind: 'read' },
            { name: 'admin', desc: 'The admin account of this asset contract (SAC).', args: [], returns: 'Address', kind: 'read' }
          ], SEP41.slice(5), [
            { name: 'mint', desc: 'Create new tokens for an address. Admin only (SAC).', args: [{ name: 'to', type: 'Address' }, { name: 'amount', type: 'i128' }], returns: '()', kind: 'write' },
            { name: 'clawback', desc: 'Remove tokens from an address. Admin only, asset must allow clawback (SAC).', args: [{ name: 'from', type: 'Address' }, { name: 'amount', type: 'i128' }], returns: '()', kind: 'write' },
            { name: 'set_admin', desc: 'Hand admin rights to a new address. Current admin only (SAC).', args: [{ name: 'new_admin', type: 'Address' }], returns: '()', kind: 'write' },
            { name: 'set_authorized', desc: 'Authorize or deauthorize an account to hold this asset. Admin only (SAC).', args: [{ name: 'id', type: 'Address' }, { name: 'authorize', type: 'bool' }], returns: '()', kind: 'write' }
          ])
        },
        sep41: {
          label: 'SEP-41 token',
          contractName: 'SEP-41 token contract',
          functions: SEP41
        },
        router: {
          label: 'Soroswap Router',
          contractName: 'Soroswap Router',
          functions: [
            { name: 'get_amounts_out', desc: 'Quote a swap: given an input amount and a token path, returns the amounts at each hop using live pool reserves. The last value is what you would receive.', args: [{ name: 'amount_in', type: 'i128', hint: 'In the input token’s smallest unit' }, { name: 'path', type: 'Vec<Address>', hint: 'Comma-separated token contract addresses — first is the token in, last is the token out' }], returns: 'Vec<i128>', kind: 'read' },
            { name: 'get_amounts_in', desc: 'Quote a swap backwards: given the exact output amount wanted and a token path, returns the amounts needed at each hop. The first value is what you would pay.', args: [{ name: 'amount_out', type: 'i128' }, { name: 'path', type: 'Vec<Address>', hint: 'Comma-separated token contract addresses — first is the token in, last is the token out' }], returns: 'Vec<i128>', kind: 'read' },
            { name: 'get_amount_out', desc: 'Price one hop from raw reserves: output for a given input, including the 0.3% LP fee.', args: [{ name: 'amount_in', type: 'i128' }, { name: 'reserve_in', type: 'i128' }, { name: 'reserve_out', type: 'i128' }], returns: 'i128', kind: 'read' },
            { name: 'get_amount_in', desc: 'Price one hop from raw reserves: input required for a given output, including the 0.3% LP fee.', args: [{ name: 'amount_out', type: 'i128' }, { name: 'reserve_in', type: 'i128' }, { name: 'reserve_out', type: 'i128' }], returns: 'i128', kind: 'read' },
            { name: 'quote', desc: 'Equivalent amount of the other asset for given reserves, ignoring fees.', args: [{ name: 'amount_a', type: 'i128' }, { name: 'reserve_a', type: 'i128' }, { name: 'reserve_b', type: 'i128' }], returns: 'i128', kind: 'read' },
            { name: 'swap_exact_tokens_for_tokens', desc: 'Swap an exact input amount along a path for as much output as possible, at or above a minimum. Requires auth from the sender.', args: [{ name: 'amount_in', type: 'i128' }, { name: 'amount_out_min', type: 'i128' }, { name: 'path', type: 'Vec<Address>', hint: 'Comma-separated token contract addresses' }, { name: 'to', type: 'Address' }, { name: 'deadline', type: 'u64', hint: 'Unix timestamp — the swap fails after this time' }], returns: 'Vec<i128>', kind: 'write' },
            { name: 'swap_tokens_for_exact_tokens', desc: 'Swap along a path for an exact output amount, paying at most a maximum input. Requires auth from the sender.', args: [{ name: 'amount_out', type: 'i128' }, { name: 'amount_in_max', type: 'i128' }, { name: 'path', type: 'Vec<Address>', hint: 'Comma-separated token contract addresses' }, { name: 'to', type: 'Address' }, { name: 'deadline', type: 'u64', hint: 'Unix timestamp — the swap fails after this time' }], returns: 'Vec<i128>', kind: 'write' },
            { name: 'add_liquidity', desc: 'Deposit a token pair into its pool and receive LP shares. Returns (amount_a, amount_b, liquidity). Requires auth from the provider.', args: [{ name: 'token_a', type: 'Address' }, { name: 'token_b', type: 'Address' }, { name: 'amount_a_desired', type: 'i128' }, { name: 'amount_b_desired', type: 'i128' }, { name: 'amount_a_min', type: 'i128' }, { name: 'amount_b_min', type: 'i128' }, { name: 'to', type: 'Address' }, { name: 'deadline', type: 'u64', hint: 'Unix timestamp' }], returns: '(i128, i128, i128)', kind: 'write' },
            { name: 'remove_liquidity', desc: 'Burn LP shares and withdraw both tokens from a pool. Returns (amount_a, amount_b). Requires auth from the share holder.', args: [{ name: 'token_a', type: 'Address' }, { name: 'token_b', type: 'Address' }, { name: 'liquidity', type: 'i128', hint: 'LP shares to burn, in the pair token’s smallest unit' }, { name: 'amount_a_min', type: 'i128' }, { name: 'amount_b_min', type: 'i128' }, { name: 'to', type: 'Address' }, { name: 'deadline', type: 'u64', hint: 'Unix timestamp' }], returns: '(i128, i128)', kind: 'write' }
          ]
        },
        factory: {
          label: 'Soroswap Factory',
          contractName: 'Soroswap Factory',
          functions: [
            { name: 'get_pair', desc: 'The pair (pool) contract address for two tokens, in either order.', args: [{ name: 'token_a', type: 'Address' }, { name: 'token_b', type: 'Address' }], returns: 'Address', kind: 'read' },
            { name: 'all_pairs_length', desc: 'How many pairs this factory has created.', args: [], returns: 'u32', kind: 'read' },
            { name: 'fee_to', desc: 'The account that receives the protocol fee share, if fee collection is on.', args: [], returns: 'Address', kind: 'read' },
            { name: 'fee_to_setter', desc: 'The admin account allowed to change the fee settings.', args: [], returns: 'Address', kind: 'read' },
            { name: 'create_pair', desc: 'Deploy a new pair contract for two tokens and return its address. Permissionless — but the pair must not already exist.', args: [{ name: 'token_a', type: 'Address' }, { name: 'token_b', type: 'Address' }], returns: 'Address', kind: 'write' },
            { name: 'set_fee_to', desc: 'Set the account that receives the protocol fee share. Fee-to-setter only.', args: [{ name: 'new_fee_to', type: 'Address' }], returns: '()', kind: 'write' },
            { name: 'set_fee_to_setter', desc: 'Hand the fee-admin role to a new account. Current fee-to-setter only.', args: [{ name: 'new_setter', type: 'Address' }], returns: '()', kind: 'write' }
          ]
        },
        'blend-pool': {
          label: 'Blend v2 pool',
          contractName: 'Blend v2 lending pool',
          functions: [
            { name: 'get_admin', desc: 'The admin account of this lending pool.', args: [], returns: 'Address', kind: 'read' },
            { name: 'get_config', desc: 'The pool’s configuration — oracle, backstop, status and limits — as a struct.', args: [], returns: 'PoolConfig', kind: 'read' },
            { name: 'get_reserve_list', desc: 'Every asset (token contract) this pool lends and accepts as collateral.', args: [], returns: 'Vec<Address>', kind: 'read' },
            { name: 'get_reserve', desc: 'Full reserve data for one asset — rates, indexes, supply and borrow totals — as a struct.', args: [{ name: 'asset', type: 'Address', hint: 'Token contract address, e.g. from get_reserve_list' }], returns: 'Reserve', kind: 'read' },
            { name: 'get_positions', desc: 'An account’s positions in this pool — liabilities, collateral and supply amounts by reserve index — as a struct.', args: [{ name: 'account', type: 'Address', hint: 'Account (G…) or contract (C…) to inspect' }], returns: 'Positions', kind: 'read' },
            { name: 'submit', desc: 'The pool’s single entry point for lending actions: each request supplies, withdraws, borrows or repays one reserve. Requires auth from “from”.', args: [{ name: 'from', type: 'Address' }, { name: 'spender', type: 'Address', hint: 'Usually the same as “from”' }, { name: 'to', type: 'Address', hint: 'Usually the same as “from”' }, { name: 'requests', type: 'Vec<Request>', hint: 'JSON array of requests. request_type: 0 supply · 1 withdraw · 2 supply collateral · 3 withdraw collateral · 4 borrow · 5 repay. Amounts in the asset’s smallest unit.' }], returns: 'i128', kind: 'write' },
            { name: 'claim', desc: 'Claim BLND emissions earned by an account for the given reserve token indexes.', args: [{ name: 'from', type: 'Address' }, { name: 'reserve_token_ids', type: 'Vec<u32>', hint: 'Comma-separated reserve indexes, e.g. 0, 1' }, { name: 'to', type: 'Address' }], returns: 'i128', kind: 'write' },
            { name: 'set_admin', desc: 'Hand pool admin rights to a new account. Current admin only.', args: [{ name: 'new_admin', type: 'Address' }], returns: '()', kind: 'write' }
          ]
        }
      };

      /* Real deployed contracts — the only presets this page ships. */
      var PRESETS = {
        xlm: { name: 'XLM Stellar Asset Contract', ifaceKey: 'sac', ids: {
          testnet: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
          mainnet: 'CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA' } },
        usdc: { name: 'USDC Stellar Asset Contract', ifaceKey: 'sac', ids: {
          testnet: 'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA',
          mainnet: 'CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75' } },
        router: { name: 'Soroswap Router', ifaceKey: 'router', ids: {
          mainnet: 'CAG5LRYQ5JVEUI5TEID72EYOVX44TTUJT5BQR2J6J77FH65PCCFAJDDH',
          testnet: 'CCJUD55AG6W5HAI5LRVNKAE5WDP5XGZBUDS5WNTIVDU7O264UZZE7BRD' } },
        factory: { name: 'Soroswap Factory', ifaceKey: 'factory', ids: {
          mainnet: 'CA4HEQTL2WPEUYKYKCDOHCDNIV4QHNJ7EL4J4NQ6VADP7SYHVRYZ7AW2' } },
        blnd: { name: 'Blend BLND token', ifaceKey: 'sep41', ids: {
          mainnet: 'CD25MNVTZDL4Y3XBCPCJXGXATV5WUHHOWMYFF4YBEGU5FCPGMYTVG5JY' } },
        blendpool: { name: 'Blend v2 Fixed lending pool', ifaceKey: 'blend-pool', ids: {
          mainnet: 'CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD' } }
      };
      var ADDR_INDEX = {};
      Object.keys(PRESETS).forEach(function (k) {
        Object.keys(PRESETS[k].ids).forEach(function (n) {
          ADDR_INDEX[PRESETS[k].ids[n]] = { presetKey: k, network: n };
        });
      });

      var state = {
        network: 'testnet',
        contractId: PRESETS.xlm.ids.testnet,
        ifaceKey: 'sac',
        customName: 'XLM Stellar Asset Contract',
        verified: false,
        checkedMissing: false,
        wasmHash: null,
        selected: null,
        sims: 0
      };

      function $(id) { return document.getElementById(id); }
      function net() { return NETWORKS[state.network]; }
      function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
          return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
      }
      function shortHash(h) { return h ? h.slice(0, 16) + '…' + h.slice(-8) : '—'; }

      /* ---------- live network status (plain JSON-RPC, no SDK needed) ---------- */
      function rpcCall(method, params) {
        return fetch(net().rpc, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: method, params: params || {} })
        }).then(function (r) {
          if (!r.ok) throw new Error('RPC HTTP ' + r.status);
          return r.json();
        }).then(function (j) {
          if (j.error) throw new Error(j.error.message || 'RPC error');
          return j.result;
        });
      }

      function refreshNetwork() {
        var pill = $('netPill');
        var label = net().label;
        rpcCall('getHealth').then(function (h) {
          $('statHealth').textContent = h.status || 'healthy';
          pill.classList.add('ok'); pill.classList.remove('bad');
          $('netPillText').textContent = label + ' · live';
        }).catch(function () {
          $('statHealth').textContent = 'unreachable';
          pill.classList.add('bad'); pill.classList.remove('ok');
          $('netPillText').textContent = label + ' · RPC unreachable';
          $('statLedgerSub').textContent = 'could not reach the RPC from this browser';
        });
        rpcCall('getLatestLedger').then(function (l) {
          if (l && l.sequence) {
            $('statLedger').textContent = Number(l.sequence).toLocaleString('en-US');
            $('statLedgerSub').textContent = 'protocol v' + (l.protocolVersion || '—') + ' · fetched just now';
          }
        }).catch(function () { /* health handler already reports */ });
      }

      /* ---------- contract verification via SDK (when CDN loaded) ---------- */
      function sdkReady() { return typeof window.StellarSdk !== 'undefined' && window.StellarSdk.rpc; }

      function verifyContract(id) {
        if (!sdkReady()) {
          return rpcCall('getHealth').then(function () {
            return { checked: false, reason: 'sdk-unavailable' };
          });
        }
        var S = window.StellarSdk;
        var server = new S.rpc.Server(net().rpc);
        var key = S.xdr.LedgerKey.contractData(new S.xdr.LedgerKeyContractData({
          contract: new S.Contract(id).address(),
          key: S.xdr.ScVal.scvLedgerKeyContractInstance(),
          durability: S.xdr.ContractDataDurability.persistent()
        }));
        return server.getLedgerEntries(key).then(function (res) {
          if (!res.entries || !res.entries.length) return { checked: true, exists: false };
          var wasm = null;
          try {
            var inst = res.entries[0].val.contractData().val().instance();
            var exec = inst.executable();
            if (exec.switch().name === 'contractExecutableWasm') {
              wasm = exec.wasmHash().toString('hex');
            } else { wasm = '(built-in contract — no Wasm)'; }
          } catch (e) { /* leave null */ }
          return { checked: true, exists: true, wasmHash: wasm, ledger: res.latestLedger };
        });
      }

      /* ---------- rendering: contract card + function list ---------- */
      function explorerUrl(id) {
        return 'https://stellar.expert/explorer/' + net().explorerNet + '/contract/' + id;
      }

      function renderContractCard() {
        $('contractIdShown').textContent = state.contractId;
        var iface = INTERFACES[state.ifaceKey];
        $('metaName').textContent = state.customName || iface.contractName;
        $('metaNetwork').textContent = net().label;
        $('metaIface').textContent = iface.label;
        $('metaWasm').textContent = state.wasmHash ? shortHash(state.wasmHash) : '— run a lookup to fetch';
        $('metaExplorer').href = explorerUrl(state.contractId);
        $('callNetLabel').textContent = 'simulated against live ' + state.network;
        var badge = $('contractBadge');
        if (state.verified) {
          badge.className = 'badge badge-green';
          badge.textContent = 'Verified on ' + state.network + ' · instance entry found';
        } else if (state.checkedMissing) {
          badge.className = 'badge badge-gold';
          badge.textContent = 'Checked · no instance entry on ' + state.network;
        } else {
          badge.className = 'badge badge-gold';
          badge.textContent = 'Preset loaded · not yet verified';
        }
      }

      function renderFunctions() {
        var iface = INTERFACES[state.ifaceKey];
        var fns = iface.functions;
        $('fnCount').textContent = fns.length + (fns.length === 1 ? ' function' : ' functions');
        if ($('ifaceSelect').value !== state.ifaceKey) $('ifaceSelect').value = state.ifaceKey;
        var html = '';
        fns.forEach(function (fn, i) {
          var sig = fn.name + '(' + fn.args.map(function (a) { return a.name + ': ' + a.type; }).join(', ') + ')';
          html += '<li class="fn-item' + (state.selected === i ? ' active' : '') + '">' +
            '<button type="button" class="fn-btn" data-fn="' + i + '">' +
            '<span class="fn-sig">' + esc(sig) + ' <span class="ret">→ ' + esc(fn.returns) + '</span></span>' +
            '<span class="fn-desc" style="display:block">' + esc(fn.desc) + '</span>' +
            '<span class="fn-tags">' +
            (fn.kind === 'read'
              ? '<span class="badge badge-green">read · free to simulate</span>'
              : '<span class="badge badge-gold">write · needs signature to submit</span>') +
            '</span></button></li>';
        });
        $('fnList').innerHTML = html;
        var btns = $('fnList').querySelectorAll('[data-fn]');
        for (var i = 0; i < btns.length; i++) {
          btns[i].addEventListener('click', function () {
            selectFunction(parseInt(this.getAttribute('data-fn'), 10));
          });
        }
      }

      /* ---------- call panel ---------- */
      function cliArgValue(type, v) {
        if (type === 'Vec<Address>') {
          var parts = v.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
          return "'[" + parts.map(function (p) { return '"' + p + '"'; }).join(',') + "]'";
        }
        if (type === 'Vec<u32>') {
          var nums = v.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
          return "'[" + nums.join(',') + "]'";
        }
        return v;
      }
      function buildCli(fn, values) {
        var parts = ['stellar contract invoke', '  --id ' + state.contractId, '  --source-account YOUR_SECRET_KEY', '  --network ' + state.network, '  --', '  ' + fn.name];
        fn.args.forEach(function (a, i) {
          var v = values[i] !== '' && values[i] != null ? values[i] : ('<' + a.type + '>');
          parts.push('  --' + a.name + ' ' + cliArgValue(a.type, v));
        });
        return parts.join(' \\\n');
      }

      function selectFunction(idx) {
        state.selected = idx;
        renderFunctions();
        var fn = INTERFACES[state.ifaceKey].functions[idx];
        var body = $('callBody');
        var sig = fn.name + '(' + fn.args.map(function (a) { return a.name + ': ' + a.type; }).join(', ') + ') → ' + fn.returns;
        var html = '<div class="call-body">' +
          '<h4>' + esc(sig) + '</h4>' +
          '<p class="fn-desc">' + esc(fn.desc) + '</p>' +
          '<form id="callForm">';
        if (!fn.args.length) {
          html += '<p class="no-args">This function takes no arguments — just run it.</p>';
        }
        fn.args.forEach(function (a, i) {
          html += '<div class="field"><label for="arg' + i + '">' + esc(a.name) + '<span class="type">' + esc(a.type) + '</span></label>';
          if (a.type === 'bool') {
            html += '<select id="arg' + i + '" data-arg="' + i + '"><option value="true">true</option><option value="false">false</option></select>';
          } else if (a.type === 'Vec<Request>') {
            html += '<textarea id="arg' + i + '" data-arg="' + i + '" spellcheck="false" placeholder=\'[{"request_type": 2, "address": "C…", "amount": "10000000"}]\'></textarea>';
          } else {
            var ph = a.type === 'Address' ? 'G… or C…'
              : a.type === 'Vec<Address>' ? 'C…, C…'
              : a.type === 'Vec<u32>' ? '0, 1'
              : a.type === 'String' ? 'Type a value…'
              : a.type === 'Symbol' ? 'e.g. XLM' : '0';
            html += '<input id="arg' + i + '" data-arg="' + i + '" type="text" spellcheck="false" autocomplete="off" placeholder="' + ph + '" />';
          }
          if (a.hint) html += '<div class="hint">' + esc(a.hint) + '</div>';
          html += '</div>';
        });
        html += '<div class="call-actions">' +
          '<button class="btn btn-primary" type="submit" id="simBtn">Simulate call</button>' +
          (fn.kind === 'write' ? '<span class="badge badge-gold" style="align-self:center">Simulation only — submitting needs your wallet signature</span>' : '') +
          '</div></form>' +
          '<div class="cli-block"><div class="rlabel"><span>Run it for real · Stellar CLI</span>' +
          '<button class="copy-btn" type="button" id="copyCliBtn">Copy</button></div>' +
          '<pre class="code" id="cliPre"></pre></div>' +
          '</div>';
        body.innerHTML = html;
        updateCli();
        var inputs = body.querySelectorAll('[data-arg]');
        for (var i = 0; i < inputs.length; i++) inputs[i].addEventListener('input', updateCli);
        $('copyCliBtn').addEventListener('click', function () { copyText($('cliPre').textContent, this); });
        $('callForm').addEventListener('submit', function (ev) { ev.preventDefault(); runSimulation(fn); });
        if (window.innerWidth < 900) {
          $('callPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }

      function currentValues(fn) {
        return fn.args.map(function (a, i) {
          var el = $('arg' + i);
          return el ? el.value.trim() : '';
        });
      }
      function updateCli() {
        if (state.selected == null) return;
        var fn = INTERFACES[state.ifaceKey].functions[state.selected];
        var pre = $('cliPre');
        if (pre) pre.textContent = buildCli(fn, currentValues(fn));
      }

      function showResult(label, text, ok) {
        var box = $('resultBox');
        box.classList.add('show');
        $('resultLabel').textContent = label;
        var pre = $('resultPre');
        pre.textContent = text;
        pre.className = 'code ' + (ok ? 'result-ok' : 'result-err');
      }

      function copyText(text, btn) {
        function done() {
          if (!btn) return;
          var old = btn.textContent;
          btn.textContent = 'Copied ✓';
          setTimeout(function () { btn.textContent = old; }, 1600);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(function () { fallback(); });
        } else fallback();
        function fallback() {
          var ta = document.createElement('textarea');
          ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); done(); } catch (e) { /* noop */ }
          document.body.removeChild(ta);
        }
      }

      /* ---------- argument encoding ---------- */
      function requestScVal(S, r) {
        if (!r || typeof r !== 'object') throw new Error('each request must be a JSON object');
        var entries = [
          new S.xdr.ScMapEntry({
            key: S.xdr.ScVal.scvSymbol('address'),
            val: S.Address.fromString(String(r.address)).toScVal()
          }),
          new S.xdr.ScMapEntry({
            key: S.xdr.ScVal.scvSymbol('amount'),
            val: S.nativeToScVal(BigInt(r.amount), { type: 'i128' })
          }),
          new S.xdr.ScMapEntry({
            key: S.xdr.ScVal.scvSymbol('request_type'),
            val: S.xdr.ScVal.scvU32(Number(r.request_type))
          })
        ];
        return S.xdr.ScVal.scvMap(entries);
      }
      function toScVal(S, type, raw) {
        switch (type) {
          case 'Address': return S.Address.fromString(raw).toScVal();
          case 'i128': case 'u128': case 'i64': case 'u64':
            return S.nativeToScVal(BigInt(raw), { type: type });
          case 'i32': case 'u32':
            return S.nativeToScVal(parseInt(raw, 10), { type: type });
          case 'bool': return S.nativeToScVal(raw === 'true', { type: 'bool' });
          case 'Symbol': return S.nativeToScVal(raw, { type: 'symbol' });
          case 'String': return S.nativeToScVal(raw, { type: 'string' });
          case 'Vec<Address>':
            return S.xdr.ScVal.scvVec(raw.split(',').map(function (s) {
              return S.Address.fromString(s.trim()).toScVal();
            }));
          case 'Vec<u32>':
            return S.xdr.ScVal.scvVec(raw.split(',').map(function (s) {
              return S.xdr.ScVal.scvU32(parseInt(s.trim(), 10));
            }));
          case 'Vec<Request>': {
            var parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) throw new Error('requests must be a JSON array');
            return S.xdr.ScVal.scvVec(parsed.map(function (r) { return requestScVal(S, r); }));
          }
          default: return S.nativeToScVal(raw, { type: 'string' });
        }
      }
      function formatNative(v, depth) {
        depth = depth || 0;
        if (v === null || v === undefined) return 'unit ()';
        if (typeof v === 'bigint') return v.toString();
        if (Array.isArray(v)) {
          if (depth > 2) return '[ … ]';
          return '[ ' + v.map(function (x) { return formatNative(x, depth + 1); }).join(', ') + ' ]';
        }
        if (typeof v === 'object') {
          if (v instanceof Uint8Array) return 'bytes(' + v.length + ')';
          try { return JSON.stringify(v, function (k, val) { return typeof val === 'bigint' ? val.toString() : val; }, 2); }
          catch (e) { return String(v); }
        }
        return String(v);
      }

      /* ---------- simulation ---------- */
      function runSimulation(fn) {
        var values = currentValues(fn);
        for (var i = 0; i < fn.args.length; i++) {
          if (values[i] === '') {
            showResult('Missing argument', 'Fill in “' + fn.args[i].name + '” (' + fn.args[i].type + ') before simulating.', false);
            return;
          }
        }
        var btn = $('simBtn');
        btn.disabled = true; btn.textContent = 'Simulating…';
        showResult('Simulating', 'Sending simulateTransaction to ' + net().rpc + ' …', true);

        function finish() { btn.disabled = false; btn.textContent = 'Simulate call'; }

        if (!sdkReady()) {
          showResult('SDK unavailable',
            'The Stellar SDK could not be loaded in this browser, so the call can’t be simulated here.\n\nRun it with the Stellar CLI command shown below instead — it performs the same call against ' + state.network + '.', false);
          finish(); return;
        }
        var S = window.StellarSdk;
        var scVals;
        try {
          scVals = fn.args.map(function (a, i) { return toScVal(S, a.type, values[i]); });
        } catch (e) {
          showResult('Argument error', 'Could not encode an argument: ' + e.message, false);
          finish(); return;
        }
        try {
          var server = new S.rpc.Server(net().rpc);
          var source = new S.Account(net().simSource, '0');
          var contract = new S.Contract(state.contractId);
          var tx = new S.TransactionBuilder(source, { fee: '100', networkPassphrase: net().passphrase })
            .addOperation(contract.call.apply(contract, [fn.name].concat(scVals)))
            .setTimeout(60)
            .build();
          server.simulateTransaction(tx).then(function (sim) {
            state.sims += 1; $('statSims').textContent = state.sims;
            if (S.rpc.Api.isSimulationError(sim)) {
              showResult('Simulation error — the contract rejected the call',
                String(sim.error) + '\n\nThis is the real answer from ' + state.network + ': the arguments may be wrong, the account may not be authorized, or this contract may not implement “' + fn.name + '”.', false);
            } else if (S.rpc.Api.isSimulationSuccess(sim)) {
              var out = '';
              try { out = formatNative(S.scValToNative(sim.result.retval)); }
              catch (e) { out = '(return value could not be decoded in-browser)'; }
              var extra = '';
              if (sim.minResourceFee) extra = '\n\nMinimum resource fee: ' + Number(sim.minResourceFee).toLocaleString('en-US') + ' stroops';
              if (fn.kind === 'write' && sim.result && sim.result.auth && sim.result.auth.length) {
                extra += '\nAuthorizations required to submit for real: ' + sim.result.auth.length;
              }
              showResult('Simulation succeeded · live ' + state.network + ' result', out + extra, true);
            } else {
              showResult('Simulation needs restore', 'The RPC reports this call needs archived state restored before it can run. Try a read on a recently-used contract, or run the CLI command below.', false);
            }
            finish();
          }).catch(function (err) {
            showResult('Network error', 'The simulation request failed: ' + (err && err.message ? err.message : err) + '\n\nCheck your connection, or run the same call with the CLI command below.', false);
            finish();
          });
        } catch (e) {
          showResult('Could not build the call', e.message, false);
          finish();
        }
      }

      /* ---------- network switching ---------- */
      function applyNetwork(n) {
        state.network = n;
        state.verified = false; state.checkedMissing = false; state.wasmHash = null;
        $('netTestnet').classList.toggle('active', n === 'testnet');
        $('netMainnet').classList.toggle('active', n === 'mainnet');
        $('statNetwork').textContent = net().label;
        $('statNetworkSub').textContent = net().host;
        $('rpcHost').textContent = net().host;
        $('mainnetNote').hidden = n !== 'mainnet';
        $('friendbotChip').style.display = n === 'mainnet' ? 'none' : '';
        $('netPillText').textContent = net().label + ' · connecting…';
        $('netPill').classList.remove('ok', 'bad');
        $('statLedger').textContent = '—';
        $('statLedgerSub').textContent = 'fetching from RPC…';
        renderContractCard();
        updateCli();
        refreshNetwork();
      }

      function setNetwork(n) {
        if (n === state.network) return;
        applyNetwork(n);
        doLookup(state.contractId, { keepIface: true, keepNetwork: true });
      }

      /* ---------- lookup ---------- */
      function setStatus(msg, kind) {
        var el = $('lookupStatus');
        el.textContent = msg;
        el.className = 'lookup-status show ' + (kind || '');
      }
      function validContractId(id) { return /^C[A-Z2-7]{55}$/.test(id); }

      function doLookup(id, opts) {
        opts = opts || {};
        var known = ADDR_INDEX[id];
        if (opts.network && opts.network !== state.network) applyNetwork(opts.network);
        else if (!opts.network && known && known.network !== state.network && !opts.keepNetwork) applyNetwork(known.network);
        state.contractId = id;
        state.verified = false; state.checkedMissing = false; state.wasmHash = null;
        if (opts.ifaceKey) state.ifaceKey = opts.ifaceKey;
        else if (known && !opts.keepIface) state.ifaceKey = PRESETS[known.presetKey].ifaceKey;
        if (opts.name) state.customName = opts.name;
        else if (known && !opts.keepIface) state.customName = PRESETS[known.presetKey].name;
        else if (!opts.keepIface) state.customName = null;
        renderContractCard(); renderFunctions();
        if (state.selected != null && INTERFACES[state.ifaceKey].functions[state.selected]) {
          selectFunction(state.selected);
        } else if (INTERFACES[state.ifaceKey].functions.length) {
          selectFunction(0);
        }
        $('workspaceSub').textContent = (state.customName ? state.customName + ' · ' : 'Contract ') +
          id.slice(0, 8) + '…' + id.slice(-6) + ' on ' + state.network +
          ' · interface: ' + INTERFACES[state.ifaceKey].label;
        var btn = $('lookupBtn');
        btn.disabled = true; btn.textContent = 'Checking ' + state.network + '…';
        setStatus('Asking the Soroban RPC whether this contract exists on ' + state.network + '…', '');
        verifyContract(id).then(function (res) {
          btn.disabled = false; btn.textContent = 'Look up contract';
          if (res.checked && res.exists) {
            state.verified = true; state.wasmHash = res.wasmHash;
            setStatus('Found on ' + state.network + ' ✓ — instance entry is live' + (res.ledger ? ' (checked at ledger ' + Number(res.ledger).toLocaleString('en-US') + ')' : '') + '. Pick a function below and simulate a call.', 'good');
          } else if (res.checked && !res.exists) {
            state.checkedMissing = true;
            setStatus('No instance entry for this ID on ' + state.network + '. It may live on the other network, not be deployed yet, or be archived. The interface below still loads — simulations will return the RPC’s real error.', 'err');
          } else {
            setStatus('The live check could not run in this browser (the Stellar SDK did not load), but the RPC itself is reachable. The interface is loaded below — use the explorer link to confirm the contract, and the CLI command to call it.', 'err');
          }
          renderContractCard();
        }).catch(function (err) {
          btn.disabled = false; btn.textContent = 'Look up contract';
          setStatus('Could not reach the Soroban RPC from this browser (' + (err && err.message ? err.message : 'network error') + '). The interface is loaded below; try again, or verify the contract on stellar.expert.', 'err');
          renderContractCard();
        });
      }

      function loadPreset(presetKey, network) {
        var p = PRESETS[presetKey];
        var id = p.ids[network];
        if (!id) return;
        $('contractInput').value = id;
        doLookup(id, { ifaceKey: p.ifaceKey, name: p.name, network: network });
        document.getElementById('workspace').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }

      /* ---------- wiring ---------- */
      $('lookupForm').addEventListener('submit', function (ev) {
        ev.preventDefault();
        var id = $('contractInput').value.trim().toUpperCase();
        $('contractInput').value = id;
        if (!validContractId(id)) {
          setStatus('That doesn’t look like a contract ID — it should be 56 characters, start with C, and use the Stellar base32 alphabet (A–Z, 2–7).', 'err');
          return;
        }
        doLookup(id);
        document.getElementById('workspace').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });

      $('netTestnet').addEventListener('click', function () { setNetwork('testnet'); });
      $('netMainnet').addEventListener('click', function () { setNetwork('mainnet'); });

      var presetChips = document.querySelectorAll('[data-preset-chip]');
      for (var c = 0; c < presetChips.length; c++) {
        presetChips[c].addEventListener('click', function () {
          var parts = this.getAttribute('data-preset-chip').split(':');
          loadPreset(parts[0], parts[1]);
        });
      }
      $('friendbotChip').addEventListener('click', function () {
        window.open('https://friendbot.stellar.org', '_blank', 'noopener');
      });
      $('recheckBtn').addEventListener('click', function () {
        doLookup(state.contractId, { keepIface: true, keepNetwork: true, name: state.customName });
      });
      $('copyIdBtn').addEventListener('click', function () { copyText(state.contractId, this); });
      $('ifaceSelect').addEventListener('change', function () {
        state.ifaceKey = this.value;
        state.customName = null;
        renderContractCard(); renderFunctions(); selectFunction(0);
        $('workspaceSub').textContent = 'Contract ' + state.contractId.slice(0, 8) + '…' + state.contractId.slice(-6) +
          ' on ' + state.network + ' · interface: ' + INTERFACES[state.ifaceKey].label;
      });

      var presetBtns = document.querySelectorAll('[data-preset]');
      for (var b = 0; b < presetBtns.length; b++) {
        presetBtns[b].addEventListener('click', function () {
          loadPreset(this.getAttribute('data-preset'), this.getAttribute('data-net'));
        });
      }

      /* ---------- init ---------- */
      refreshNetwork();
      setInterval(refreshNetwork, 30000);
      renderContractCard();
      renderFunctions();
      selectFunction(3); // balance — the most instructive first call
    })();
;
(function () {
        var links = document.querySelectorAll('.activity a[data-nav]');
        for (var i = 0; i < links.length; i++) {
          links[i].addEventListener('click', function () {
            for (var j = 0; j < links.length; j++) links[j].classList.remove('active');
            this.classList.add('active');
          });
        }
      })();
