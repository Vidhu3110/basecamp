import { useState, useEffect, useRef, useCallback } from 'react'
import Editor, { useMonaco } from '@monaco-editor/react'
import { useTheme } from '../hooks/useTheme'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  Plus, Trash2, Save, FileCode2, Loader2, Check, Pencil,
  X, Play, Copy, WrapText, ChevronDown, ChevronRight,
  Terminal, Minus, Map, Type, Wand2, Sparkles,
  Trophy, Code2, Layers, Database, Layout, Search, Clock, Settings,
  Circle, CheckCircle
} from 'lucide-react'
import Card from '../components/shared/Card'
import Button from '../components/shared/Button'
import Input from '../components/shared/Input'
import Badge from '../components/shared/Badge'
import PageTransition from '../components/shared/PageTransition'

const FONT_OPTIONS = [
  { id: "'JetBrains Mono',monospace",   label: 'JetBrains Mono' },
  { id: "'Fira Code',monospace",         label: 'Fira Code'      },
  { id: "'Cascadia Code',monospace",     label: 'Cascadia Code'  },
  { id: "'Comic Mono',monospace",        label: 'Comic Mono 😄'  },
]

const LANGUAGES = [
  { id: 'python',     label: 'Python',     ext: '.py'   },
  { id: 'cpp',        label: 'C++',        ext: '.cpp'  },
  { id: 'c',          label: 'C',          ext: '.c'    },
  { id: 'java',       label: 'Java',       ext: '.java' },
  { id: 'javascript', label: 'JavaScript', ext: '.js'   },
  { id: 'typescript', label: 'TypeScript', ext: '.ts'   },
  { id: 'go',         label: 'Go',         ext: '.go'   },
  { id: 'rust',       label: 'Rust',       ext: '.rs'   },
  { id: 'sql',        label: 'SQL',        ext: '.sql'  },
  { id: 'html',       label: 'HTML',       ext: '.html' },
  { id: 'css',        label: 'CSS',        ext: '.css'  },
  { id: 'markdown',   label: 'Markdown',   ext: '.md'   },
  { id: 'json',       label: 'JSON',       ext: '.json' },
  { id: 'bash',       label: 'Bash',       ext: '.sh'   },
  { id: 'plaintext',  label: 'Plain Text', ext: '.txt'  },
]

const LANG_COLORS = {
  python: '#3b82f6', cpp: '#06b6d4', c: '#0ea5e9',
  java: '#f97316', javascript: '#eab308', typescript: '#3b82f6',
  go: '#06b6d4', rust: '#f97316', sql: '#a855f7',
  html: '#ef4444', css: '#6366f1', markdown: '#10b981',
  json: '#f59e0b', bash: '#84cc16', plaintext: '#6b7280',
}

const DIFF_STYLE = {
  Easy: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20',
  Medium: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20',
  Hard: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
}

const STATUS_MAP = {
  todo:        { label: 'To Do',       icon: Circle,      color: 'var(--text-muted)' },
  in_progress: { label: 'In Progress', icon: Clock,       color: 'var(--accent)' },
  done:        { label: 'Done',        icon: CheckCircle, color: 'var(--accent-3)' }
}

const RUNNABLE = new Set(['python', 'javascript', 'cpp', 'c', 'java', 'bash'])

const SNIPPETS = {
  python: [
    { label: 'def',    detail: 'Function definition', insert: 'def ${1:name}(${2:args}):\n\t${3:pass}' },
    { label: 'class',  detail: 'Class definition',    insert: 'class ${1:Name}:\n\tdef __init__(self):\n\t\t${2:pass}' },
    { label: 'for',    detail: 'For loop',            insert: 'for ${1:i} in ${2:range(10)}:\n\t${3:pass}' },
    { label: 'while',  detail: 'While loop',          insert: 'while ${1:condition}:\n\t${2:pass}' },
    { label: 'if',     detail: 'If statement',        insert: 'if ${1:condition}:\n\t${2:pass}' },
    { label: 'try',    detail: 'Try/except',          insert: 'try:\n\t${1:pass}\nexcept ${2:Exception} as e:\n\t${3:print(e)}' },
    { label: 'main',   detail: 'Main guard',          insert: 'if __name__ == "__main__":\n\t${1:main()}' },
    { label: 'lc',     detail: 'List comprehension',  insert: '[${1:x} for ${2:x} in ${3:iterable}]' },
    { label: 'dc',     detail: 'Dict comprehension',  insert: '{${1:k}: ${2:v} for ${3:k}, ${4:v} in ${5:items}}' },
    { label: 'print',  detail: 'print()',             insert: 'print(${1})' },
    { label: 'import', detail: 'Import module',       insert: 'import ${1:module}' },
    { label: 'from',   detail: 'From import',         insert: 'from ${1:module} import ${2:name}' },
  ],
  cpp: [
    { label: 'main',     detail: 'Main with bits/stdc++', insert: '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n\t${1:// code}\n\treturn 0;\n}' },
    { label: '#include', detail: 'Include header',        insert: '#include <${1:iostream}>' },
    { label: 'cout',     detail: 'Print to stdout',       insert: 'cout << ${1:"Hello"} << endl;' },
    { label: 'cin',      detail: 'Read from stdin',       insert: 'cin >> ${1:var};' },
    { label: 'for',      detail: 'For loop',              insert: 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n\t${3}\n}' },
    { label: 'while',    detail: 'While loop',            insert: 'while (${1:condition}) {\n\t${2}\n}' },
    { label: 'vector',   detail: 'Vector',                insert: 'vector<${1:int}> ${2:v};' },
    { label: 'map',      detail: 'Map',                   insert: 'map<${1:string}, ${2:int}> ${3:m};' },
    { label: 'sort',     detail: 'Sort',                  insert: 'sort(${1:v}.begin(), ${1:v}.end());' },
    { label: 'class',    detail: 'Class',                 insert: 'class ${1:Name} {\npublic:\n\t${2}\n};' },
    { label: 'struct',   detail: 'Struct',                insert: 'struct ${1:Name} {\n\t${2}\n};' },
  ],
  javascript: [
    { label: 'fn',      detail: 'Function',          insert: 'function ${1:name}(${2:args}) {\n\t${3}\n}' },
    { label: 'arrow',   detail: 'Arrow function',    insert: 'const ${1:name} = (${2:args}) => {\n\t${3}\n}' },
    { label: 'async',   detail: 'Async function',    insert: 'async function ${1:name}(${2:args}) {\n\t${3}\n}' },
    { label: 'log',     detail: 'console.log',       insert: 'console.log(${1})' },
    { label: 'class',   detail: 'Class',             insert: 'class ${1:Name} {\n\tconstructor(${2}) {\n\t\t${3}\n\t}\n}' },
    { label: 'for',     detail: 'For loop',          insert: 'for (let ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n\t${3}\n}' },
    { label: 'forof',   detail: 'For...of',          insert: 'for (const ${1:item} of ${2:items}) {\n\t${3}\n}' },
    { label: 'map',     detail: 'Array.map',         insert: '${1:arr}.map(${2:item} => ${3})' },
    { label: 'filter',  detail: 'Array.filter',      insert: '${1:arr}.filter(${2:item} => ${3})' },
    { label: 'promise', detail: 'New Promise',       insert: 'new Promise((resolve, reject) => {\n\t${1}\n})' },
  ],
  java: [
    { label: 'main',    detail: 'Main method',        insert: 'public static void main(String[] args) {\n\t${1}\n}' },
    { label: 'class',   detail: 'Class',              insert: 'public class ${1:Name} {\n\t${2}\n}' },
    { label: 'sout',    detail: 'System.out.println', insert: 'System.out.println(${1});' },
    { label: 'for',     detail: 'For loop',           insert: 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n\t${3}\n}' },
    { label: 'foreach', detail: 'Enhanced for',       insert: 'for (${1:Type} ${2:item} : ${3:list}) {\n\t${4}\n}' },
    { label: 'list',    detail: 'ArrayList',          insert: 'List<${1:String}> ${2:list} = new ArrayList<>();' },
    { label: 'map',     detail: 'HashMap',            insert: 'Map<${1:String}, ${2:Integer}> ${3:map} = new HashMap<>();' },
  ],
}

const TEMPLATE_SNIPPETS = {
  cpp: [
    {
      name: "BFS (Breadth-First Search)",
      desc: "Queue-based traversal of a graph",
      code: `void bfs(int start, const vector<vector<int>>& adj) {\n    vector<bool> visited(adj.size(), false);\n    queue<int> q;\n    visited[start] = true;\n    q.push(start);\n    while (!q.empty()) {\n        int u = q.front(); q.pop();\n        // Process node u\n        for (int v : adj[u]) {\n            if (!visited[v]) {\n                visited[v] = true;\n                q.push(v);\n            }\n        }\n    }\n}`
    },
    {
      name: "DFS (Depth-First Search)",
      desc: "Recursive traversal of a graph",
      code: `void dfs(int u, const vector<vector<int>>& adj, vector<bool>& visited) {\n    visited[u] = true;\n    // Process node u\n    for (int v : adj[u]) {\n        if (!visited[v]) {\n            dfs(v, adj, visited);\n        }\n    }\n}`
    },
    {
      name: "Dijkstra's Algorithm",
      desc: "Shortest path in weighted graph",
      code: `vector<int> dijkstra(int start, const vector<vector<pair<int, int>>>& adj) {\n    int n = adj.size();\n    vector<int> dist(n, 1e9);\n    priority_queue<pair<int, int>, vector<pair<int, int>>, greater<pair<int, int>>> pq;\n    dist[start] = 0;\n    pq.push({0, start});\n    while (!pq.empty()) {\n        auto [d, u] = pq.top(); pq.pop();\n        if (d > dist[u]) continue;\n        for (auto [v, w] : adj[u]) {\n            if (dist[u] + w < dist[v]) {\n                dist[v] = dist[u] + w;\n                pq.push({dist[v], v});\n            }\n        }\n    }\n    return dist;\n}`
    },
    {
      name: "DSU (Disjoint Set Union)",
      desc: "Union-Find structure with path compression & rank",
      code: `struct DSU {\n    vector<int> parent, rank;\n    DSU(int n) {\n        parent.resize(n);\n        iota(parent.begin(), parent.end(), 0);\n        rank.assign(n, 0);\n    }\n    int find(int i) {\n        if (parent[i] == i) return i;\n        return parent[i] = find(parent[i]);\n    }\n    bool unite(int i, int j) {\n        int root_i = find(i);\n        int root_j = find(j);\n        if (root_i != root_j) {\n            if (rank[root_i] < rank[root_j]) swap(root_i, root_j);\n            parent[root_j] = root_i;\n            if (rank[root_i] == rank[root_j]) rank[root_i]++;\n            return true;\n        }\n        return false;\n    }\n};`
    },
    {
      name: "Segment Tree",
      desc: "Range sum query & Point update",
      code: `struct SegmentTree {\n    int n;\n    vector<int> tree;\n    SegmentTree(int n) : n(n), tree(4 * n, 0) {}\n    void update(int node, int start, int end, int idx, int val) {\n        if (start == end) {\n            tree[node] = val;\n            return;\n        }\n        int mid = (start + end) / 2;\n        if (idx <= mid) update(2 * node, start, mid, idx, val);\n        else update(2 * node + 1, mid + 1, end, idx, val);\n        tree[node] = tree[2 * node] + tree[2 * node + 1];\n    }\n    int query(int node, int start, int end, int l, int r) {\n        if (r < start || end < l) return 0;\n        if (l <= start && end <= r) return tree[node];\n        int mid = (start + end) / 2;\n        return query(2 * node, start, mid, l, r) + query(2 * node + 1, mid + 1, end, l, r);\n    }\n};`
    },
    {
      name: "Trie (Prefix Tree)",
      desc: "String search structure",
      code: `struct TrieNode {\n    TrieNode* children[26] = {};\n    bool is_end = false;\n};\nclass Trie {\n    TrieNode* root;\npublic:\n    Trie() { root = new TrieNode(); }\n    void insert(string word) {\n        TrieNode* curr = root;\n        for (char c : word) {\n            if (!curr->children[c - 'a']) curr->children[c - 'a'] = new TrieNode();\n            curr = curr->children[c - 'a'];\n        }\n        curr->is_end = true;\n    }\n    bool search(string word) {\n        TrieNode* curr = root;\n        for (char c : word) {\n            if (!curr->children[c - 'a']) return false;\n            curr = curr->children[c - 'a'];\n        }\n        return curr->is_end;\n    }\n};`
    }
  ],
  python: [
    {
      name: "BFS (Breadth-First Search)",
      desc: "Queue-based graph traversal",
      code: `from collections import deque\n\ndef bfs(start, adj):\n    visited = [False] * len(adj)\n    q = deque([start])\n    visited[start] = True\n    while q:\n        u = q.popleft()\n        # Process node u\n        for v in adj[u]:\n            if not visited[v]:\n                visited[v] = True\n                q.append(v)`
    },
    {
      name: "DFS (Depth-First Search)",
      desc: "Recursive graph traversal",
      code: `def dfs(u, adj, visited):\n    visited[u] = True\n    # Process node u\n    for v in adj[u]:\n        if not visited[v]:\n            dfs(v, adj, visited)`
    },
    {
      name: "Dijkstra's Algorithm",
      desc: "Shortest path in weighted graph",
      code: `import heapq\n\ndef dijkstra(start, adj):\n    n = len(adj)\n    dist = [float('inf')] * n\n    dist[start] = 0\n    pq = [(0, start)]\n    while pq:\n        d, u = heapq.heappop(pq)\n        if d > dist[u]:\n            continue\n        for v, w in adj[u]:\n            if dist[u] + w < dist[v]:\n                dist[v] = dist[u] + w\n                heapq.heappush(pq, (dist[v], v))\n    return dist`
    },
    {
      name: "DSU (Disjoint Set Union)",
      desc: "Union-Find structure with path compression & rank",
      code: `class DSU:\n    def __init__(self, n):\n        self.parent = list(range(n))\n        self.rank = [0] * n\n\n    def find(self, i):\n        if self.parent[i] == i:\n            return i\n        self.parent[i] = self.find(self.parent[i])\n        return self.parent[i]\n\n    def union(self, i, j):\n        root_i = self.find(i)\n        root_j = self.find(j)\n        if root_i != root_j:\n            if self.rank[root_i] < self.rank[root_j]:\n                root_i, root_j = root_j, root_i\n            self.parent[root_j] = root_i\n            if self.rank[root_i] == self.rank[root_j]:\n                self.rank[root_i] += 1\n            return True\n        return False`
    },
    {
      name: "Segment Tree",
      desc: "Range sum query & Point update",
      code: `class SegmentTree:\n    def __init__(self, n):\n        self.n = n\n        self.tree = [0] * (4 * n)\n\n    def update(self, node, start, end, idx, val):\n        if start == end:\n            self.tree[node] = val\n            return\n        mid = (start + end) // 2\n        if idx <= mid:\n            self.update(2 * node, start, mid, idx, val)\n        else:\n            self.update(2 * node + 1, mid + 1, end, idx, val)\n        self.tree[node] = self.tree[2 * node] + self.tree[2 * node + 1]\n\n    def query(self, node, start, end, l, r):\n        if r < start or end < l:\n            return 0\n        if l <= start and end <= r:\n            return self.tree[node]\n        mid = (start + end) // 2\n        return self.query(2 * node, start, mid, l, r) + self.query(2 * node + 1, mid + 1, end, l, r)`
    },
    {
      name: "Trie (Prefix Tree)",
      desc: "String search structure",
      code: `class TrieNode:\n    def __init__(self):\n        self.children = {}\n        self.is_end = False\n\nclass Trie:\n    def __init__(self):\n        self.root = TrieNode()\n\n    def insert(self, word: str):\n        curr = self.root\n        for c in word:\n            if c not in curr.children:\n                curr.children[c] = TrieNode()\n            curr = curr.children[c]\n        curr.is_end = True\n\n    def search(self, word: str) -> bool:\n        curr = self.root\n        for c in word:\n            if c not in curr.children:\n                return False\n            curr = curr.children[c]\n        return curr.is_end`
    }
  ],
  javascript: [
    {
      name: "BFS (Breadth-First Search)",
      desc: "Queue-based graph traversal",
      code: `function bfs(start, adj) {\n    const visited = Array(adj.length).fill(false);\n    const queue = [start];\n    visited[start] = true;\n    while (queue.length > 0) {\n        const u = queue.shift();\n        // Process node u\n        for (const v of adj[u]) {\n            if (!visited[v]) {\n                visited[v] = true;\n                queue.push(v);\n            }\n        }\n    }\n}`
    },
    {
      name: "DFS (Depth-First Search)",
      desc: "Recursive graph traversal",
      code: `function dfs(u, adj, visited) {\n    visited[u] = true;\n    // Process node u\n    for (const v of adj[u]) {\n        if (!visited[v]) {\n            dfs(v, adj, visited);\n        }\n    }\n}`
    },
    {
      name: "DSU (Disjoint Set Union)",
      desc: "Union-Find structure with path compression & rank",
      code: `class DSU {\n    constructor(n) {\n        this.parent = Array.from({length: n}, (_, i) => i);\n        this.rank = Array(n).fill(0);\n    }\n    find(i) {\n        if (this.parent[i] === i) return i;\n        return this.parent[i] = this.find(this.parent[i]);\n    }\n    union(i, j) {\n        let root_i = this.find(i);\n        let root_j = this.find(j);\n        if (root_i !== root_j) {\n            if (this.rank[root_i] < this.rank[root_j]) {\n                [root_i, root_j] = [root_j, root_i];\n            }\n            this.parent[root_j] = root_i;\n            if (this.rank[root_i] === this.rank[root_j]) this.rank[root_i]++;\n            return true;\n        }\n        return false;\n    }\n}`
    }
  ],
  java: [
    {
      name: "BFS (Breadth-First Search)",
      desc: "Queue-based graph traversal",
      code: `void bfs(int start, List<List<Integer>> adj) {\n    boolean[] visited = new boolean[adj.size()];\n    Queue<Integer> q = new LinkedList<>();\n    visited[start] = true;\n    q.add(start);\n    while (!q.isEmpty()) {\n        int u = q.poll();\n        // Process node u\n        for (int v : adj.get(u)) {\n            if (!visited[v]) {\n                visited[v] = true;\n                q.add(v);\n            }\n        }\n    }\n}`
    },
    {
      name: "DFS (Depth-First Search)",
      desc: "Recursive graph traversal",
      code: `void dfs(int u, List<List<Integer>> adj, boolean[] visited) {\n    visited[u] = true;\n    // Process node u\n    for (int v : adj.get(u)) {\n        if (!visited[v]) {\n            dfs(v, adj, visited);\n        }\n    }\n}`
    },
    {
      name: "DSU (Disjoint Set Union)",
      desc: "Union-Find structure with path compression & rank",
      code: `class DSU {\n    int[] parent, rank;\n    public DSU(int n) {\n        parent = new int[n];\n        for (int i = 0; i < n; i++) parent[i] = i;\n        rank = new int[n];\n    }\n    public int find(int i) {\n        if (parent[i] == i) return i;\n        return parent[i] = find(parent[i]);\n    }\n    public boolean union(int i, int j) {\n        int root_i = find(i);\n        int root_j = find(j);\n        if (root_i != root_j) {\n            if (rank[root_i] < rank[root_j]) {\n                int temp = root_i; root_i = root_j; root_j = temp;\n            }\n            parent[root_j] = root_i;\n            if (rank[root_i] == rank[root_j]) rank[root_i]++;\n            return true;\n        }\n        return false;\n    }\n}`
    }
  ]
}

const langColor = id => LANG_COLORS[id] || '#6b7280'
const langLabel = id => LANGUAGES.find(l => l.id === id)?.label || id
const langExt   = id => LANGUAGES.find(l => l.id === id)?.ext   || ''

const getCategoryMeta = (categoryName) => {
  const name = (categoryName || 'General').toLowerCase().trim()
  
  if (name.includes('leet') || name.includes('lc') || name.includes('interview') || name.includes('solve')) {
    return { icon: Trophy, color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.08)' }
  }
  if (name.includes('algo') || name.includes('recursion') || name.includes('sort') || name.includes('search') || name.includes('math') || name.includes('tree') || name.includes('graph') || name.includes('scheduler')) {
    return { icon: Code2, color: '#a855f7', bg: 'rgba(168, 85, 247, 0.08)' }
  }
  if (name.includes('struct') || name.includes('list') || name.includes('array') || name.includes('stack') || name.includes('queue') || name.includes('map') || name.includes('set')) {
    return { icon: Layers, color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.08)' }
  }
  if (name.includes('back') || name.includes('api') || name.includes('db') || name.includes('sql') || name.includes('server') || name.includes('concurrency') || name.includes('thread')) {
    return { icon: Database, color: '#10b981', bg: 'rgba(16, 185, 129, 0.08)' }
  }
  if (name.includes('front') || name.includes('ui') || name.includes('css') || name.includes('react') || name.includes('web') || name.includes('style') || name.includes('html')) {
    return { icon: Layout, color: '#ec4899', bg: 'rgba(236, 72, 153, 0.08)' }
  }
  
  return { icon: FileCode2, color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.08)' }
}

function computeLineDiff(oldCode, newCode) {
  const oldLines = (oldCode || '').split('\n')
  const newLines = (newCode || '').split('\n')
  
  let dp = Array(oldLines.length + 1).fill(null).map(() => Array(newLines.length + 1).fill(0))
  for (let i = 1; i <= oldLines.length; i++) {
    for (let j = 1; j <= newLines.length; j++) {
      if (oldLines[i - 1] === newLines[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1])
      }
    }
  }
  
  let i = oldLines.length
  let j = newLines.length
  let diff = []
  
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
      diff.unshift({ type: 'normal', text: oldLines[i - 1] })
      i--
      j--
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      diff.unshift({ type: 'added', text: newLines[j - 1] })
      j--
    } else {
      diff.unshift({ type: 'removed', text: oldLines[i - 1] })
      i--
    }
  }
  
  return diff
}

function formatRelativeTime(dateString) {
  if (!dateString) return ''
  try {
    let utcDateString = dateString
    if (typeof dateString === 'string' && !dateString.includes('Z') && !dateString.includes('+')) {
      utcDateString = dateString.replace(' ', 'T') + 'Z'
    }
    const date = new Date(utcDateString)
    const now = new Date()
    const diffMs = now - date
    const diffSec = Math.floor(diffMs / 1000)
    const diffMin = Math.floor(diffSec / 60)
    const diffHour = Math.floor(diffMin / 60)
    const diffDay = Math.floor(diffHour / 24)

    if (diffSec < 60) return 'Just now'
    if (diffMin < 60) return `${diffMin}m`
    if (diffHour < 24) return `${diffHour}h`
    if (diffDay === 1) return 'Yesterday'
    if (diffDay < 7) return `${diffDay}d`
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  } catch {
    return ''
  }
}

// ── New File Modal ────────────────────────────────────────────────────────────
function NewFileModal({ onClose, onCreate }) {
  const [name, setName]         = useState('')
  const [language, setLanguage] = useState('python')

  function handleSubmit(e) {
    e.preventDefault()
    if (!name.trim()) return
    const ext       = langExt(language)
    const finalName = name.trim().endsWith(ext) ? name.trim() : name.trim() + ext
    onCreate(finalName, language)
  }

  return (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md" onClick={onClose}>
      <div className="glass-l2 w-full max-w-md p-6 relative flex flex-col gap-4" onClick={e => e.stopPropagation()}>
        <Button variant="icon" onClick={onClose} className="absolute top-4 right-4 text-foreground-muted hover:text-foreground p-1">
          <X size={16} />
        </Button>
        <div className="flex items-center gap-3 select-none">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--accent)] shadow-[0_2px_12px_rgba(124,108,255,0.3)]">
            <FileCode2 size={18} className="text-white" />
          </div>
          <h2 className="font-heading font-bold text-lg text-foreground">New File</h2>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <label className="block text-[10px] font-bold text-foreground-muted mb-1.5 uppercase tracking-wider font-heading">
              File Name
            </label>
            <Input autoFocus value={name} onChange={e => setName(e.target.value)}
              placeholder="e.g. solution"
              className="w-full text-xs py-2" />
            <span className="text-[10px] text-foreground-muted mt-1.5 block font-sans">
              Extension is added automatically
            </span>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-foreground-muted mb-2 uppercase tracking-wider font-heading">
              Language
            </label>
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5">
              {LANGUAGES.map(l => {
                const isSelected = language === l.id
                return (
                  <button type="button" key={l.id} onClick={() => setLanguage(l.id)}
                    className="flex flex-col items-center gap-1.5 px-1 py-2 rounded-xl text-[10px] font-medium transition-all cursor-pointer select-none"
                    style={{
                      background:  isSelected ? `${langColor(l.id)}1A` : 'var(--glass)',
                      border:      isSelected ? `1.5px solid ${langColor(l.id)}` : '1.5px solid var(--glass-border)',
                      color:       isSelected ? langColor(l.id) : 'var(--text-muted)',
                    }}>
                    <span className="w-1.5 h-1.5 rounded-full" style={{ background: langColor(l.id) }} />
                    {l.label}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="flex gap-2 justify-end pt-1">
            <Button type="button" onClick={onClose} variant="glass" className="py-2 px-4 text-xs font-semibold">
              Cancel
            </Button>
            <Button type="submit" variant="primary" className="py-2 px-4 text-xs font-bold text-background">
              Create File
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── Rename Modal ──────────────────────────────────────────────────────────────
function RenameModal({ file, onClose, onRename }) {
  const [name, setName] = useState(file.name)
  return (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md" onClick={onClose}>
      <div className="glass-l2 w-full max-w-xs p-5 relative flex flex-col gap-4" onClick={e => e.stopPropagation()}>
        <Button variant="icon" onClick={onClose} className="absolute top-4 right-4 text-foreground-muted hover:text-foreground p-1">
          <X size={16} />
        </Button>
        <h2 className="font-heading font-bold text-base text-foreground">Rename File</h2>
        <form onSubmit={e => { e.preventDefault(); name.trim() && onRename(name.trim()) }} className="flex flex-col gap-4">
          <Input autoFocus value={name} onChange={e => setName(e.target.value)}
            className="w-full text-xs py-2" />
          <div className="flex gap-2 justify-end">
            <Button type="button" onClick={onClose} variant="glass" className="py-2 px-4 text-xs font-semibold">
              Cancel
            </Button>
            <Button type="submit" variant="primary" className="py-2 px-4 text-xs font-bold text-background">
              Rename
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── Tab Bar ───────────────────────────────────────────────────────────────────
function TabBar({ openTabs, activeId, files, dirtyFiles, onSwitch, onClose }) {
  return (
    <div className="flex items-end overflow-x-auto border-b border-[var(--glass-border)] bg-[var(--bg-2)]/50 shrink-0 scrollbar-hide min-h-[36px] select-none">
      
      {/* Permanent Library Tab */}
      <div 
        key="library-tab" 
        className="flex items-center gap-1.5 px-3.5 cursor-pointer transition-all border-r border-[var(--glass-border)] h-9 relative"
        onClick={() => onSwitch(null)}
        style={{
          borderBottom: activeId === null ? '2px solid var(--accent)' : '2px solid transparent',
          background: activeId === null ? 'var(--surface)' : 'transparent',
          color: activeId === null ? 'var(--text)' : 'var(--text-muted)',
        }}
      >
        <Code2 size={13} style={{ color: activeId === null ? 'var(--accent)' : 'var(--text-muted)' }} />
        <span className={`text-xs ${activeId === null ? 'font-bold' : 'font-medium'} whitespace-nowrap font-heading`}>Code Library</span>
      </div>

      {openTabs.map(id => {
        const file = files.find(f => f.id === id)
        if (!file) return null
        const isActive = id === activeId
        const isDirty  = dirtyFiles.has(id)
        return (
          <div 
            key={id} 
            className="flex items-center gap-2 px-3.5 cursor-pointer group transition-all border-r border-[var(--glass-border)] h-9 relative"
            onClick={() => onSwitch(id)}
            style={{
              borderBottom: isActive ? `2px solid ${langColor(file.language)}` : '2px solid transparent',
              background: isActive ? 'var(--surface)' : 'transparent',
              color: isActive ? 'var(--text)' : 'var(--text-muted)',
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: langColor(file.language) }} />
            <span className={`text-xs ${isActive ? 'font-semibold' : 'font-normal'} whitespace-nowrap font-heading`}>{file.name}</span>
            {isDirty && <span className="w-1 h-1 rounded-full bg-[var(--accent)] flex-shrink-0" />}
            <button 
              onClick={e => { e.stopPropagation(); onClose(id) }}
              className="opacity-0 group-hover:opacity-60 hover:!opacity-100 transition-opacity rounded p-0.5 ml-1 text-foreground-muted"
            >
              <X size={11} />
            </button>
          </div>
        )
      })}
    </div>
  )
}

// ── Output Panel ──────────────────────────────────────────────────────────────
function OutputPanel({ output, running, onClose, stdin, setStdin }) {
  const scrollRef = useRef(null)
  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight }, [output])
  return (
    <div className="h-60 shrink-0 border-t border-white/5 flex flex-col bg-[#090d13]">
      <div className="flex items-center justify-between px-4 h-8 border-b border-white/5 shrink-0 select-none">
        <div className="flex items-center gap-2">
          <Terminal size={12} className="text-blue-400" />
          <span className="text-[10px] text-foreground-muted font-bold uppercase tracking-wider font-heading">Code Execution Console</span>
          {running && <Loader2 size={11} className="animate-spin text-blue-400" />}
        </div>
        <Button variant="icon" onClick={onClose} className="text-foreground-muted hover:text-foreground p-0.5">
          <X size={13} />
        </Button>
      </div>
      
      {/* Content Area with Split Column */}
      <div className="flex flex-1 min-h-0">
        {/* Custom Input (Stdin) Section */}
        <div className="w-[30%] border-r border-white/5 flex flex-col p-3">
          <div className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider mb-1.5 font-heading">
            Custom Input (stdin)
          </div>
          <textarea
            value={stdin}
            onChange={e => setStdin(e.target.value)}
            placeholder="Type custom inputs here..."
            className="flex-1 bg-white/5 border border-white/10 rounded-lg text-foreground font-mono text-xs p-2 outline-none resize-none focus:border-[var(--accent)]/50"
          />
        </div>
        
        {/* Output Section */}
        <div className="flex-1 flex flex-col">
          <div 
            ref={scrollRef} 
            className="flex-1 overflow-y-auto px-4 py-3 font-mono text-xs leading-relaxed text-foreground select-text"
          >
            {running && !output?.lines?.length && <span className="text-blue-400">Running...</span>}
            {output?.lines?.map((line, i) => (
              <div 
                key={i} 
                className={`whitespace-pre-wrap break-all ${
                  line.type === 'stderr' ? 'text-rose-400' : line.type === 'success' ? 'text-emerald-400' : 'text-slate-100'
                }`}
              >
                {line.text || '\u00A0'}
              </div>
            ))}
            {output?.returncode !== undefined && !running && (
              <div className={`mt-2.5 text-[10px] font-mono opacity-60 ${output.returncode === 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                Process exited with code {output.returncode}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
const DARK_THEME = {
  base: 'vs-dark', inherit: true,
  rules: [
    { token: '',             foreground: 'cdd6f4' },
    { token: 'comment',      foreground: '6272a4', fontStyle: 'italic' },
    { token: 'keyword',      foreground: 'cba6f7', fontStyle: 'bold' },
    { token: 'string',       foreground: 'a6e3a1' },
    { token: 'number',       foreground: 'fab387' },
    { token: 'type',         foreground: '89dceb' },
    { token: 'variable',     foreground: 'cdd6f4' },
    { token: 'function',     foreground: '89b4fa' },
    { token: 'operator',     foreground: '89dceb' },
    { token: 'class',        foreground: 'f38ba8' },
    { token: 'delimiter',    foreground: '94e2d5' },
    { token: 'tag',          foreground: 'f38ba8' },
    { token: 'attribute.name', foreground: 'fab387' },
    { token: 'attribute.value', foreground: 'a6e3a1' },
  ],
  colors: {
    'editor.background':            '#11162a', // Align with Level 0-1 aesthetics
    'editor.foreground':            '#cdd6f4',
    'editor.lineHighlightBackground': '#1d233c',
    'editor.selectionBackground':   '#45475a',
    'editor.inactiveSelectionBackground': '#313244',
    'editorLineNumber.foreground':  '#585b70',
    'editorLineNumber.activeForeground': '#7C6CFF',
    'editorCursor.foreground':      '#7C6CFF',
    'editorIndentGuide.background': '#1e243b',
    'editorIndentGuide.activeBackground': '#3e476e',
    'editorWidget.background':      '#0a0f1e',
    'editorWidget.border':          '#313244',
    'editorSuggestWidget.background': '#0a0f1e',
    'editorSuggestWidget.border':   '#313244',
    'editorSuggestWidget.selectedBackground': '#1e243b',
    'scrollbarSlider.background':   '#45475a55',
    'scrollbarSlider.hoverBackground': '#585b70',
    'scrollbar.shadow':             '#00000000',
  },
}

export default function CodeEditorPage() {
  const toast       = useToast()
  const { theme }   = useTheme() || {}
  const monaco      = useMonaco()
  const monacoTheme = theme === 'light' ? 'light' : 'catppuccin-mocha'

  const [files,        setFiles]        = useState([])
  const [openTabs,     setOpenTabs]     = useState([])
  const [activeId,     setActiveId]     = useState(null)
  const [fileContents, setFileContents] = useState({})
  const [dirtyFiles,   setDirtyFiles]   = useState(new Set())
  const [loading,      setLoading]      = useState(true)
  const [saving,       setSaving]       = useState(false)
  const [saved,        setSaved]        = useState(false)
  const [showNewModal, setShowNewModal] = useState(false)
  const [renameFile,   setRenameFile]   = useState(null)
  const [fontSize,     setFontSize]     = useState(14)
  const [fontFamily,   setFontFamily]   = useState(FONT_OPTIONS[0].id)
  const [wordWrap,     setWordWrap]     = useState(false)
  const [minimap,      setMinimap]      = useState(false)
  const [running,      setRunning]      = useState(false)
  const [output,       setOutput]       = useState(null)
  const [showOutput,   setShowOutput]   = useState(false)
  const [copied,       setCopied]       = useState(false)
  const [cursorPos,    setCursorPos]    = useState({ line: 1, col: 1 })
  const [showSettings,   setShowSettings]   = useState(false)
  const [aiCompleting,   setAiCompleting]   = useState(false)
  const [aiPromptOpen,   setAiPromptOpen]   = useState(false)  // show prompt input
  const [aiPromptText,   setAiPromptText]   = useState('')
  const [aiPlan,         setAiPlan]         = useState(null)   // { plan, code }
  const [catalogSearch,  setCatalogSearch]  = useState('')
  const [organizing,     setOrganizing]     = useState(false)

  async function aiOrganizeLibrary() {
    if (files.length === 0) return
    setOrganizing(true)
    try {
      const provider = localStorage.getItem('ai_provider') || undefined
      const model = localStorage.getItem('ai_model') || undefined
      const r = await api.post('/code/auto-organize', { provider, model })
      if (r.ok) {
        const data = await r.json()
        setFiles(data)
        toast.success('Library successfully organized by AI!')
      } else {
        const err = await r.json()
        toast.error(err.detail || 'AI failed to organize library')
      }
    } catch (err) {
      toast.error('AI failed to organize library')
    } finally {
      setOrganizing(false)
    }
  }

  const saveTimerRef  = useRef({})
  const editorRef     = useRef(null)
  const activeFile    = files.find(f => f.id === activeId)
  const activeContent = fileContents[activeId] ?? ''

  // State for new features
  const [stdin, setStdin] = useState('')
  const [syncingLeetcode, setSyncingLeetcode] = useState(false)
  const [complexityText, setComplexityText] = useState('')
  const [explainingComplexity, setExplainingComplexity] = useState(false)
  const [showComplexity, setShowComplexity] = useState(false)
  const [showSnippets, setShowSnippets] = useState(false)

  async function syncLeetcodeFiles() {
    setSyncingLeetcode(true)
    try {
      const provider = localStorage.getItem('ai_provider') || undefined
      const model = localStorage.getItem('ai_model') || undefined
      const r = await api.post('/code/sync-leetcode', { provider, model })
      if (r.ok) {
        const data = await r.json()
        setFiles(data)
        toast.success('LeetCode problems successfully synchronized and categorized!')
      } else {
        const err = await r.json()
        toast.error(err.detail || 'Failed to sync LeetCode problems')
      }
    } catch (err) {
      toast.error('Failed to sync LeetCode problems')
    } finally {
      setSyncingLeetcode(false)
    }
  }

  async function explainComplexity() {
    if (!activeFile) return
    setExplainingComplexity(true)
    setShowComplexity(true)
    setShowSnippets(false)
    setComplexityText('')
    try {
      const provider = localStorage.getItem('ai_provider') || undefined
      const model = localStorage.getItem('ai_model') || undefined
      
      const systemPrompt = "You are an expert code complexity analyzer. Analyze the user's code and calculate the exact Time Complexity and Space Complexity in Big-O notation. Explain why in clear bullet points. Suggest optimization techniques if possible. Respond using clear, professional markdown. Avoid redundant text.";
      const userPrompt = `Language: ${langLabel(activeFile.language)}\nCode:\n\`\`\`${activeFile.language}\n${activeContent}\n\`\`\``;
      
      const r = await api.post('/ai/chat', {
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        max_tokens: 2048,
        provider,
        model
      })
      if (r.ok) {
        const data = await r.json()
        setComplexityText(data.content || 'No explanation returned.')
      } else {
        const err = await r.json()
        setComplexityText(`Error: ${err.detail || 'Failed to explain complexity.'}`)
      }
    } catch (err) {
      setComplexityText(`Error: ${err.message || 'Failed to communicate with AI.'}`)
    } finally {
      setExplainingComplexity(false)
    }
  }

  const insertSnippetText = (codeText) => {
    if (!editorRef.current) {
      toast.error("Monaco editor is not ready");
      return;
    }
    const editor = editorRef.current;
    const selection = editor.getSelection();
    const range = {
      startLineNumber: selection.startLineNumber,
      startColumn: selection.startColumn,
      endLineNumber: selection.endLineNumber,
      endColumn: selection.endColumn
    };
    const op = {
      range: range,
      text: codeText,
      forceMoveMarkers: true
    };
    editor.executeEdits("snippet-insert", [op]);
    editor.focus();
    toast.success("Snippet inserted!");
  };

  // Register custom theme
  useEffect(() => {
    if (!monaco) return
    monaco.editor.defineTheme('catppuccin-mocha', DARK_THEME)
    if (theme !== 'light') monaco.editor.setTheme('catppuccin-mocha')
  }, [monaco, theme])

  // Register snippets
  useEffect(() => {
    if (!monaco) return
    const disposables = []
    Object.entries(SNIPPETS).forEach(([lang, snippets]) => {
      const d = monaco.languages.registerCompletionItemProvider(lang, {
        provideCompletionItems: (model, position) => {
          const word  = model.getWordUntilPosition(position)
          const range = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: word.startColumn, endColumn: word.endColumn }
          return { suggestions: snippets.map(s => ({ label: s.label, kind: monaco.languages.CompletionItemKind.Snippet, detail: s.detail, insertText: s.insert, insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet, range })) }
        }
      })
      disposables.push(d)
    })
    return () => disposables.forEach(d => d.dispose())
  }, [monaco])

  // Load files
  useEffect(() => {
    api.get('/code/files')
      .then(r => r.json())
      .then(data => {
        const filesList = Array.isArray(data) ? data : []
        setFiles(filesList)
        setLoading(false)
        
        // Handle pending file open from LeetCode page
        const pendingName = localStorage.getItem('code_editor_pending_file_name')
        if (pendingName) {
          localStorage.removeItem('code_editor_pending_file_name')
          const found = filesList.find(f => f.name.toLowerCase() === pendingName.toLowerCase())
          if (found) {
            api.get(`/code/files/${found.id}`)
              .then(res => res.json())
              .then(fileData => {
                setFileContents(prev => ({ ...prev, [found.id]: fileData.content || '' }))
                setOpenTabs(prev => prev.includes(found.id) ? prev : [...prev, found.id])
                setActiveId(found.id)
              })
          }
        }
      })
      .catch(() => setLoading(false))
  }, [])

  function openFile(id) {
    if (fileContents[id] !== undefined) {
      setOpenTabs(prev => prev.includes(id) ? prev : [...prev, id])
      setActiveId(id)
      return
    }
    api.get(`/code/files/${id}`)
      .then(r => r.json())
      .then(data => {
        setFileContents(prev => ({ ...prev, [id]: data.content || '' }))
        setOpenTabs(prev => prev.includes(id) ? prev : [...prev, id])
        setActiveId(id)
      })
  }

  function closeTab(id) {
    setOpenTabs(prev => {
      const next = prev.filter(t => t !== id)
      if (activeId === id) {
        const idx = prev.indexOf(id)
        setActiveId(next[Math.min(idx, next.length - 1)] ?? null)
      }
      return next
    })
    setDirtyFiles(prev => { const n = new Set(prev); n.delete(id); return n })
  }

  function handleEditorChange(value) {
    setFileContents(prev => ({ ...prev, [activeId]: value }))
    setDirtyFiles(prev => new Set([...prev, activeId]))
    setSaved(false)
    clearTimeout(saveTimerRef.current[activeId])
    saveTimerRef.current[activeId] = setTimeout(() => saveFile(activeId, value), 2000)
  }

  const saveFile = useCallback(async (id, val) => {
    if (!id) return
    setSaving(true)
    try {
      const r = await api.put(`/code/files/${id}`, { content: val })
      if (r.ok) { setSaved(true); setDirtyFiles(prev => { const n = new Set(prev); n.delete(id); return n }); setTimeout(() => setSaved(false), 2000) }
    } finally { setSaving(false) }
  }, [])

  useEffect(() => {
    const handler = e => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault()
        if (!activeId) return
        clearTimeout(saveTimerRef.current[activeId])
        saveFile(activeId, fileContents[activeId] ?? '')
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [activeId, fileContents, saveFile])

  async function deleteFile(id) {
    if (!confirm('Delete this file? This cannot be undone.')) return
    await api.delete(`/code/files/${id}`)
    setFiles(prev => prev.filter(f => f.id !== id))
    closeTab(id)
    setFileContents(prev => { const n = { ...prev }; delete n[id]; return n })
  }

  async function renameFileFn(newName) {
    const id = renameFile.id; setRenameFile(null)
    const r = await api.put(`/code/files/${id}`, { name: newName })
    const u = await r.json()
    setFiles(prev => prev.map(f => f.id === id ? { ...f, name: u.name } : f))
  }

  async function createFile(name, language) {
    try {
      const r = await api.post('/code/files', { name, language, content: '', category: 'General' })
      const data = await r.json()
      setFiles(prev => [data, ...prev])
      setShowNewModal(false)
      openFile(data.id)
      toast.success(`File "${name}" created!`)
    } catch (err) {
      toast.error('Failed to create file')
    }
  }

  async function changeLanguage(lang) {
    if (!activeId) return
    const r = await api.put(`/code/files/${activeId}`, { language: lang })
    const u = await r.json()
    setFiles(prev => prev.map(f => f.id === activeId ? { ...f, language: u.language } : f))
  }

  async function runCode() {
    if (!activeFile || !RUNNABLE.has(activeFile.language)) return
    setRunning(true); setShowOutput(true); setOutput({ lines: [] })
    try {
      const r    = await api.post('/code/run', { language: activeFile.language, content: activeContent, stdin: stdin })
      const data = await r.json()
      const lines = []
      if (data.stdout) data.stdout.split('\n').forEach(t => lines.push({ type: 'stdout', text: t }))
      if (data.stderr) {
        data.stderr.split('\n').filter(Boolean).forEach(t => lines.push({ type: 'stderr', text: t }))
      }
      if (!lines.length) lines.push({ type: 'success', text: '(no output)' })
      setOutput({ lines, returncode: data.returncode ?? 0 })
    } catch (err) {
      setOutput({ lines: [{ type: 'stderr', text: String(err) }], returncode: 1 })
    } finally { setRunning(false) }
  }

  function copyAll() {
    navigator.clipboard.writeText(activeContent).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
  }

  // Step 1: open prompt dialog
  function completeWithAI() {
    if (!activeFile) return
    setAiPromptText('')
    setAiPromptOpen(true)
  }

  // Step 2: user submitted a prompt — call AI
  async function submitAiPrompt(e) {
    e.preventDefault()
    const instruction = aiPromptText.trim()
    if (!instruction) return
    setAiPromptOpen(false)
    setAiCompleting(true)
    try {
      const userMsg = activeContent.trim()
        ? `Here is my current code:\n\`\`\`${activeFile.language}\n${activeContent}\n\`\`\`\n\nInstruction: ${instruction}`
        : `Instruction: ${instruction}\n\nLanguage: ${langLabel(activeFile.language)}`
      
      const provider = localStorage.getItem('ai_provider') || undefined
      const model = localStorage.getItem('ai_model') || undefined

      const r = await api.post('/ai/chat', {
        system: `You are a code assistant for ${langLabel(activeFile.language)}. The user will give you their existing code and an instruction.\nRules:\n- Keep ALL existing code exactly as-is unless the instruction explicitly says to change or remove it.\n- Only add, fix, or extend what the instruction asks for.\n- Do NOT rewrite or restructure code that was not mentioned.\n- Respond with ONLY valid JSON in this shape:\n{"plan": "<one sentence describing what you added/changed>", "code": "<full file with your changes merged in>"}\nNo markdown fences. No extra keys. Just that JSON.`,
        messages: [{ role: 'user', content: userMsg }],
        max_tokens: 4096,
        provider,
        model
      })
      if (!r.ok) {
        const err = await r.json().catch(() => ({ detail: 'AI completion request failed' }))
        throw new Error(err.detail || 'AI completion request failed')
      }
      const data = await r.json()
      let raw = (data.content || '').trim()

      let plan = instruction
      let code = activeContent
      let parsedSuccessfully = false

      // 1. Try to find the JSON block inside raw response
      const startIdx = raw.indexOf('{')
      const endIdx = raw.lastIndexOf('}')
      if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
        const jsonStr = raw.substring(startIdx, endIdx + 1)
        try {
          const parsed = JSON.parse(jsonStr)
          if (parsed.code !== undefined) {
            plan = parsed.plan || plan
            code = parsed.code
            parsedSuccessfully = true
          }
        } catch (e) {
          console.warn("JSON parsing failed, attempting regex fallback:", e)
          // Attempt a basic regex fallback to extract code and plan fields
          const planMatch = jsonStr.match(/"plan"\s*:\s*"([^"]+)"/)
          if (planMatch) plan = planMatch[1]

          const codeStartTerm = jsonStr.match(/"code"\s*:\s*"/)
          if (codeStartTerm) {
            const codeStartIdx = jsonStr.indexOf(codeStartTerm[0]) + codeStartTerm[0].length
            const lastQuoteIdx = jsonStr.lastIndexOf('"')
            if (lastQuoteIdx > codeStartIdx) {
              let extractedCode = jsonStr.substring(codeStartIdx, lastQuoteIdx)
              try {
                // Safely unescape quotes and newlines
                extractedCode = JSON.parse(`"${extractedCode}"`)
              } catch {
                extractedCode = extractedCode
                  .replace(/\\"/g, '"')
                  .replace(/\\n/g, '\n')
                  .replace(/\\t/g, '\t')
                  .replace(/\\\\/g, '\\')
              }
              code = extractedCode
              parsedSuccessfully = true
            }
          }
        }
      }

      // 2. If JSON parsing failed, look for markdown code blocks
      if (!parsedSuccessfully) {
        const codeBlockRegex = /```(?:[a-zA-Z0-9_-]*)\r?\n([\s\S]*?)\r?\n```/g
        const matches = [...raw.matchAll(codeBlockRegex)]
        if (matches.length > 0) {
          // Choose the largest block
          const largestBlock = matches.reduce((max, m) => m[1].length > max[1].length ? m : max, matches[0])
          code = largestBlock[1]
          parsedSuccessfully = true
        }
      }

      // 3. Fallback: If it's mostly code structure without conversational wrappers, clean it and use it
      if (!parsedSuccessfully) {
        if (raw.split('\n').length > 3 && !raw.includes('as an AI') && !raw.includes('here is the') && !raw.includes('I hope this')) {
          code = raw.replace(/^```[\w]*\r?\n?/m, '').replace(/```\s*$/m, '').trim()
          parsedSuccessfully = true
        }
      }

      if (!parsedSuccessfully) {
        throw new Error("AI returned response in an unparseable format. Please try again.")
      }

      setAiPlan({ plan, code })
    } catch (err) {
      console.error('AI complete failed:', err)
      alert(`AI error: ${err.message}`)
    } finally {
      setAiCompleting(false)
    }
  }

  // Step 3: user confirmed — apply the code
  function applyAiCompletion() {
    if (!aiPlan) return
    const { code } = aiPlan
    setFileContents(prev => ({ ...prev, [activeId]: code }))
    setDirtyFiles(prev => new Set([...prev, activeId]))
    clearTimeout(saveTimerRef.current[activeId])
    saveTimerRef.current[activeId] = setTimeout(() => saveFile(activeId, code), 500)
    setAiPlan(null)
  }

  const isRunnable = activeFile && RUNNABLE.has(activeFile.language)

  return (
    <PageTransition pageKey="code-editor">
      <div className="flex h-[calc(100vh-120px)] min-h-0 overflow-hidden relative">

        {/* Editor Column */}
        <div className="flex flex-col flex-1 min-w-0 h-full relative">

          {/* Tabs */}
          <TabBar openTabs={openTabs} activeId={activeId} files={files} dirtyFiles={dirtyFiles} onSwitch={setActiveId} onClose={closeTab} />

          {/* Toolbar */}
          {activeFile && (
            <div className="flex items-center gap-2 px-3.5 h-[46px] shrink-0 bg-[var(--glass)] border-b border-[var(--glass-border)] overflow-x-auto scrollbar-hide">

              {/* Language selector */}
              <select 
                value={activeFile.language} 
                onChange={e => changeLanguage(e.target.value)}
                className="rounded-lg px-2.5 py-1 text-xs outline-none font-bold cursor-pointer"
                style={{ 
                  backgroundColor: `${langColor(activeFile.language)}1A`, 
                  borderColor: `${langColor(activeFile.language)}40`, 
                  color: langColor(activeFile.language) 
                }}
              >
                {LANGUAGES.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}
              </select>

              <div className="w-[1px] h-4.5 bg-[var(--glass-border)] shrink-0" />

              {/* Category / Topic input */}
              <div className="flex items-center gap-2 shrink-0 select-none">
                <span className="text-[10px] font-bold text-foreground-muted uppercase tracking-wider font-heading">Topic:</span>
                <input 
                  type="text" 
                  defaultValue={activeFile.category || 'General'} 
                  key={activeFile.id + '-' + (activeFile.category || 'General')}
                  onBlur={async (e) => {
                    const newCategory = e.target.value.trim() || 'General'
                    if (newCategory === activeFile.category) return
                    setFiles(prev => prev.map(f => f.id === activeId ? { ...f, category: newCategory } : f))
                    await api.put(`/code/files/${activeId}`, { category: newCategory })
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.currentTarget.blur()
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg text-xs outline-none border border-[var(--glass-border)] bg-[var(--glass)] text-foreground font-semibold transition-colors focus:border-[var(--accent)]"
                  placeholder="e.g. General"
                />
              </div>

              <div className="w-[1px] h-4.5 bg-[var(--glass-border)] shrink-0" />

              {/* Run */}
              {isRunnable && (
                <Button 
                  onClick={runCode} 
                  disabled={running}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold shrink-0 bg-emerald-600 hover:bg-emerald-500 text-white shadow-[0_2px_10px_rgba(16,185,129,0.3)] border-none"
                >
                  {running ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}
                  <span>{running ? 'Running…' : 'Run'}</span>
                </Button>
              )}

              {/* AI Complete */}
              <Button 
                onClick={completeWithAI} 
                disabled={aiCompleting}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold shrink-0 text-background"
                title="Ask AI to edit or complete your code"
              >
                {aiCompleting ? <Loader2 size={12} className="animate-spin" /> : <Wand2 size={12} />}
                <span>{aiCompleting ? 'Completing…' : 'AI Complete'}</span>
              </Button>

              {/* AI Complexity */}
              <Button 
                onClick={explainComplexity} 
                disabled={explainingComplexity}
                variant={showComplexity ? 'primary' : 'glass'}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold shrink-0 ${
                  showComplexity ? 'text-background' : 'text-foreground-secondary'
                }`}
                title="Explain Time & Space Complexity"
              >
                {explainingComplexity ? <Loader2 size={12} className="animate-spin" /> : <Clock size={12} />}
                <span>Complexity</span>
              </Button>

              {/* Snippet Drawer Toggle */}
              <Button 
                onClick={() => { setShowSnippets(s => !s); setShowComplexity(false); }}
                variant={showSnippets ? 'primary' : 'glass'}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold shrink-0 ${
                  showSnippets ? 'text-background' : 'text-foreground-secondary'
                }`}
                title="Insert standard template snippets"
              >
                <Code2 size={12} />
                <span>Snippets</span>
              </Button>

              {/* Copy */}
              <Button 
                onClick={copyAll}
                variant="glass"
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold shrink-0 ${
                  copied ? 'text-emerald-400' : 'text-foreground-secondary'
                }`}
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                <span>{copied ? 'Copied!' : 'Copy'}</span>
              </Button>

              <div className="flex-1" />

              {/* Editor Settings Dropdown */}
              <div className="relative shrink-0 select-none">
                <Button 
                  onClick={() => setShowSettings(s => !s)}
                  variant={showSettings ? 'primary' : 'glass'}
                  className={`p-1.5 rounded-lg flex items-center justify-center shrink-0 ${
                    showSettings ? 'text-background' : 'text-foreground-secondary'
                  }`}
                  title="Editor Settings"
                >
                  <Settings size={14} />
                </Button>
                
                {showSettings && (
                  <div className="glass-l2 absolute top-[110%] right-0 z-50 p-4.5 min-w-[220px] shadow-2xl flex flex-col gap-3">
                    {/* Font Family Section */}
                    <div className="flex flex-col gap-2">
                      <span className="text-[10px] text-foreground-muted font-bold uppercase tracking-wider font-heading">Font Family</span>
                      <div className="flex flex-col gap-0.5">
                        {FONT_OPTIONS.map(f => (
                          <button 
                            key={f.id} 
                            onClick={() => setFontFamily(f.id)}
                            className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-xs transition-colors hover:bg-white/5 cursor-pointer font-medium text-left border-none bg-transparent"
                            style={{ fontFamily: f.id, color: fontFamily === f.id ? 'var(--accent)' : 'var(--text)' }}
                          >
                            <span>{f.label.replace(' 😄','')}</span>
                            {fontFamily === f.id && <Check size={10} />}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="h-[1px] bg-[var(--border)]" />

                    {/* Font Size Section */}
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-foreground-muted font-bold uppercase tracking-wider font-heading">Font Size</span>
                      <div className="flex items-center rounded-lg overflow-hidden border border-[var(--border)] bg-[var(--glass)]">
                        <button onClick={() => setFontSize(s => Math.max(10, s - 1))} className="px-2 py-1 hover:bg-[var(--glass-hover)] transition-colors cursor-pointer border-none bg-transparent text-foreground"><Minus size={10} /></button>
                        <span className="text-xs text-foreground px-2 min-w-[24px] text-center font-bold font-mono">{fontSize}px</span>
                        <button onClick={() => setFontSize(s => Math.min(28, s + 1))} className="px-2 py-1 hover:bg-[var(--glass-hover)] transition-colors cursor-pointer border-none bg-transparent text-foreground"><Plus size={10} /></button>
                      </div>
                    </div>

                    <div className="h-[1px] bg-[var(--border)]" />

                    {/* Word Wrap Section */}
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-foreground-muted font-bold uppercase tracking-wider font-heading">Word Wrap</span>
                      <Button 
                        onClick={() => setWordWrap(w => !w)} 
                        variant={wordWrap ? 'primary' : 'glass'} 
                        className={`text-[10px] py-1 px-2.5 rounded-lg ${wordWrap ? 'text-background' : 'text-foreground-secondary'}`}
                      >
                        {wordWrap ? 'Enabled' : 'Disabled'}
                      </Button>
                    </div>

                    <div className="h-[1px] bg-[var(--border)]" />

                    {/* Minimap Section */}
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-foreground-muted font-bold uppercase tracking-wider font-heading">Minimap</span>
                      <Button 
                        onClick={() => setMinimap(m => !m)} 
                        variant={minimap ? 'primary' : 'glass'} 
                        className={`text-[10px] py-1 px-2.5 rounded-lg ${minimap ? 'text-background' : 'text-foreground-secondary'}`}
                      >
                        {minimap ? 'Visible' : 'Hidden'}
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <div className="w-[1px] h-4.5 bg-[var(--glass-border)] shrink-0" />

              {/* Save state */}
              {saving ? (
                <span className="flex items-center gap-1 text-[10px] text-foreground-muted shrink-0 font-mono select-none">
                  <Loader2 size={11} className="animate-spin text-[var(--accent)]" /> Saving…
                </span>
              ) : saved ? (
                <span className="flex items-center gap-1 text-[10px] text-emerald-400 shrink-0 font-mono select-none">
                  <Check size={11} /> Saved
                </span>
              ) : dirtyFiles.has(activeId) ? (
                <span className="text-[10px] text-[var(--accent)] shrink-0 font-mono select-none">unsaved</span>
              ) : null}

              {/* Save button */}
              <Button 
                onClick={() => { clearTimeout(saveTimerRef.current[activeId]); saveFile(activeId, activeContent) }}
                className="flex items-center gap-1.5 px-3.5 py-1 rounded-lg text-xs font-bold shrink-0 text-background"
              >
                <Save size={12} /> Save
              </Button>
            </div>
          )}

          {/* Monaco Editor & Sidebars */}
          <div className="flex-1 flex min-h-0 relative overflow-hidden h-full">
            <div className="flex-1 min-h-0 h-full relative">
              {loading ? (
                <div className="flex items-center justify-center h-full">
                  <Loader2 size={24} className="animate-spin text-foreground-muted" />
                </div>
              ) : !activeFile ? (
                files.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full gap-5">
                    <FileCode2 size={60} strokeWidth={0.7} className="text-foreground-muted opacity-15" />
                    <div className="text-center select-none">
                      <p className="font-heading font-bold text-lg text-foreground mb-1">No files yet</p>
                      <p className="text-xs text-foreground-muted">Create your first script or template to get started</p>
                    </div>
                    <Button 
                      onClick={() => setShowNewModal(true)}
                      className="flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-background"
                    >
                      <Plus size={16} /> New File
                    </Button>
                  </div>
                ) : (
                  <div className="flex-1 overflow-y-auto px-6 py-6 sm:px-10 sm:py-8 flex flex-col gap-6 scrollbar-hide h-full w-full box-border">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none pb-2 border-b border-[var(--border)]">
                      <div>
                        <h2 className="font-heading font-bold text-2xl text-foreground flex items-center gap-2.5">
                          <Code2 size={20} className="text-[var(--accent)]" />
                          My Code Library
                        </h2>
                        <p className="text-xs text-foreground-muted mt-1">Organized topic catalog of your scripts and templates.</p>
                      </div>
                      
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative w-48 sm:w-56">
                          <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted pointer-events-none" />
                          <Input 
                            className="pl-8.5 py-1.5 w-full text-[11px] bg-[var(--glass)] border-[var(--glass-border)] placeholder:text-foreground-muted" 
                            placeholder="Search library..." 
                            value={catalogSearch} 
                            onChange={e => setCatalogSearch(e.target.value)} 
                          />
                          {catalogSearch && (
                            <button 
                              onClick={() => setCatalogSearch('')}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-foreground-muted hover:text-foreground transition-colors bg-transparent border-0 cursor-pointer flex items-center"
                            >
                              <X size={11} />
                            </button>
                          )}
                        </div>
                        
                        {/* LeetCode Sync button */}
                        <Button 
                          onClick={syncLeetcodeFiles}
                          disabled={syncingLeetcode}
                          className="text-xs py-1.5 px-3 rounded-lg font-bold flex items-center gap-1.5 border-none text-white bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 shadow-[0_2px_10px_rgba(245,158,11,0.25)]"
                        >
                          {syncingLeetcode ? <Loader2 size={12} className="animate-spin" /> : <Trophy size={12} />}
                          <span>Sync LeetCode</span>
                        </Button>

                        {/* AI Organize button */}
                        <Button 
                          onClick={aiOrganizeLibrary}
                          disabled={organizing || files.length === 0}
                          className="text-xs py-1.5 px-3 rounded-lg font-bold flex items-center gap-1.5 text-background"
                        >
                          {organizing ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                          <span>AI Organize</span>
                        </Button>
                        
                        <Button 
                          onClick={() => setShowNewModal(true)}
                          className="text-xs py-1.5 px-3 rounded-lg font-semibold flex items-center gap-1 text-background"
                        >
                          <Plus size={12} /> New File
                        </Button>
                      </div>
                    </div>

                    {/* Dashboard Grid */}
                    <div className="relative flex-1 min-h-[300px]">
                      {organizing && (
                        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-2xl bg-black/60 backdrop-blur-md">
                          <Loader2 size={36} className="animate-spin text-[var(--accent)]" />
                          <span className="text-sm text-foreground font-bold font-heading">AI is organizing your library...</span>
                          <span className="text-[10px] text-foreground-muted">Grouping files into relevant topics</span>
                        </div>
                      )}

                      <div className="flex flex-col gap-3 pb-8">
                        {files
                          .filter(f => 
                            f.name.toLowerCase().includes(catalogSearch.toLowerCase()) ||
                            (f.category || 'General').toLowerCase().includes(catalogSearch.toLowerCase())
                          )
                          .map(file => {
                            const noteDate = formatRelativeTime(file.updated_at)
                            const catName = file.category || 'General'
                            const meta = getCategoryMeta(catName)
                            const langColorVal = langColor(file.language)
                            
                            const isLc = !!file.leetcode
                            const lc = file.leetcode

                            return (
                              <div 
                                key={file.id} 
                                onClick={() => openFile(file.id)}
                                className="group relative flex flex-col sm:flex-row sm:items-center justify-between p-4.5 rounded-2xl cursor-pointer border border-[var(--border)]/60 bg-[var(--card)] hover:border-[var(--accent)]/40 hover:bg-[var(--glass-hover)] shadow-sm hover:shadow-md transition-all duration-200 gap-4"
                              >
                                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                                  {isLc && lc ? (
                                    <div className="p-2 rounded-xl bg-[var(--bg-2)]/60 border border-[var(--border)]/30 shrink-0">
                                      {(() => {
                                        const S = STATUS_MAP[lc.status] || STATUS_MAP.todo
                                        const StatusIcon = S.icon
                                        return <StatusIcon size={16} style={{ color: S.color }} />
                                      })()}
                                    </div>
                                  ) : (
                                    <div 
                                      className="p-2.5 rounded-xl shrink-0"
                                      style={{ backgroundColor: `${meta.color}15`, color: meta.color, border: `1px solid ${meta.color}30` }}
                                    >
                                      {(() => {
                                        const CatIcon = meta.icon
                                        return <CatIcon size={16} />
                                      })()}
                                    </div>
                                  )}
                                  
                                  <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                                    <h3 className="text-sm font-bold text-[var(--text)] truncate sm:max-w-md">
                                      {file.name}
                                    </h3>
                                    {/* Category / Tags */}
                                    <div className="flex flex-wrap gap-1.5 overflow-hidden">
                                      {isLc && lc ? (
                                        lc.tags && lc.tags.length > 0 ? (
                                          lc.tags.slice(0, 4).map(t => (
                                            <span key={t} className="text-[9px] font-semibold text-[var(--accent)] bg-[var(--accent-light)] px-2.5 py-0.5 rounded-md border border-[var(--accent)]/10">
                                              #{t}
                                            </span>
                                          ))
                                        ) : (
                                          <span className="text-[9px] font-semibold px-2.5 py-0.5 rounded-md border"
                                                style={{ color: meta.color, backgroundColor: `${meta.color}15`, borderColor: `${meta.color}30` }}>
                                            #LeetCode
                                          </span>
                                        )
                                      ) : (
                                        <span 
                                          className="text-[9px] font-semibold px-2.5 py-0.5 rounded-md border"
                                          style={{
                                            color: meta.color,
                                            backgroundColor: `${meta.color}15`,
                                            borderColor: `${meta.color}30`
                                          }}
                                        >
                                          #{catName}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                
                                <div className="flex items-center gap-4 shrink-0 justify-between sm:justify-end">
                                  {isLc && lc && (
                                    <span className={`text-[9px] font-bold py-1 px-2.5 rounded-full shrink-0 ${DIFF_STYLE[lc.difficulty || 'Medium']}`}>
                                      {lc.difficulty || 'Medium'}
                                    </span>
                                  )}

                                  <span 
                                    className="text-[9px] font-bold px-2.5 py-1 rounded-full shrink-0"
                                    style={{
                                      backgroundColor: `${langColorVal}15`,
                                      color: langColorVal,
                                      border: `1px solid ${langColorVal}30`,
                                    }}
                                  >
                                    {langLabel(file.language)}
                                  </span>
                                  
                                  <span className="text-[10px] text-foreground-muted font-mono shrink-0">
                                    {noteDate}
                                  </span>

                                  <div className="flex items-center gap-1.5 shrink-0" onClick={e => e.stopPropagation()}>
                                    <button onClick={() => setRenameFile(file)} title="Rename"
                                      className="opacity-0 group-hover:opacity-100 p-1.5 bg-transparent border-none cursor-pointer text-foreground-muted hover:text-foreground transition-opacity flex items-center justify-center rounded-lg hover:bg-white/5">
                                      <Pencil size={13} />
                                    </button>
                                    <button onClick={() => deleteFile(file.id)} title="Delete"
                                      className="opacity-0 group-hover:opacity-100 p-1.5 bg-transparent border-none cursor-pointer text-rose-500 hover:text-rose-600 transition-opacity flex items-center justify-center rounded-lg hover:bg-red-500/5">
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )
                          })
                        }
                        
                        {files.filter(f => 
                          f.name.toLowerCase().includes(catalogSearch.toLowerCase()) ||
                          (f.category || 'General').toLowerCase().includes(catalogSearch.toLowerCase())
                        ).length === 0 && (
                          <div className="text-center py-12 text-xs text-foreground-muted col-span-full border border-dashed border-[var(--border)] rounded-2xl bg-[var(--glass)]">
                            No files match your search filter.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )
              ) : (
                <Editor height="100%" language={activeFile.language} value={activeContent}
                  onChange={handleEditorChange} theme={monacoTheme}
                  onMount={editor => {
                    editorRef.current = editor
                    editor.onDidChangeCursorPosition(e => {
                      setCursorPos({ line: e.position.lineNumber, col: e.position.column })
                    })
                    // Register Jarvis inline highlight handler
                    window.__jarvisHighlightLines = (lines, comment) => {
                      const monaco = editor._themeService?._theme ? window.monaco : null
                      const model = editor.getModel()
                      if (!model) return
                      const decorations = lines.map(ln => ({
                        range: { startLineNumber: ln, endLineNumber: ln, startColumn: 1, endColumn: 999 },
                        options: {
                          isWholeLine: true,
                          className: 'jarvis-flagged-line',
                          glyphMarginClassName: 'jarvis-glyph',
                          hoverMessage: comment ? [{ value: `**Jarvis:** ${comment}` }] : undefined,
                        }
                      }))
                      // Clear old decorations and apply new
                      if (!editor.__jarvisDecorations) editor.__jarvisDecorations = []
                      editor.__jarvisDecorations = editor.deltaDecorations(editor.__jarvisDecorations, decorations)
                      // Auto-clear when user edits a flagged line
                      const disposeListener = editor.onDidChangeModelContent(() => {
                        editor.__jarvisDecorations = editor.deltaDecorations(editor.__jarvisDecorations, [])
                        disposeListener.dispose()
                      })
                    }
                  }}
                  options={{
                    fontSize,
                    fontFamily,
                    fontLigatures: true,
                    lineHeight: fontSize * 1.75,
                    letterSpacing: 0.3,
                    minimap: { enabled: minimap },
                    scrollBeyondLastLine: false,
                    padding: { top: 20, bottom: 20 },
                    lineNumbers: 'on',
                    renderLineHighlight: 'line',
                    tabSize: 4,
                    insertSpaces: true,
                    wordWrap: wordWrap ? 'on' : 'off',
                    smoothScrolling: true,
                    cursorBlinking: 'expand',
                    cursorSmoothCaretAnimation: 'on',
                    cursorWidth: 2,
                    bracketPairColorization: { enabled: true },
                    guides: { bracketPairs: true, indentation: true },
                    formatOnPaste: true,
                    automaticLayout: true,
                    suggest: { showSnippets: true },
                    quickSuggestions: true,
                    snippetSuggestions: 'top',
                    acceptSuggestionOnCommitCharacter: true,
                    renderWhitespace: 'selection',
                    scrollbar: { verticalScrollbarSize: 6, horizontalScrollbarSize: 6 },
                  }}
                />
              )}
            </div>

            {/* Interactive Snippet Drawer */}
            {activeFile && showSnippets && (
              <div className="glass-l2 w-80 h-full flex flex-col absolute right-0 top-0 bottom-0 z-40 border-l border-y-0 border-r-0 rounded-none shadow-2xl animate-slide-in-right overflow-hidden">
                <div className="flex items-center justify-between p-4 border-b border-white/5 shrink-0 select-none">
                  <div className="flex items-center gap-2">
                    <Code2 size={16} className="text-[var(--accent)]" />
                    <span className="text-xs font-bold text-foreground font-heading">Snippet Library</span>
                  </div>
                  <Button variant="icon" onClick={() => setShowSnippets(false)} className="text-foreground-muted hover:text-foreground p-1">
                    <X size={14} />
                  </Button>
                </div>
                <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3 scrollbar-thin">
                  <p className="text-xs text-foreground-muted leading-relaxed font-sans mb-1">
                    Click standard {langLabel(activeFile.language)} templates to insert instantly at cursor.
                  </p>
                  {TEMPLATE_SNIPPETS[activeFile.language]?.length > 0 ? (
                    TEMPLATE_SNIPPETS[activeFile.language].map((s, idx) => (
                      <div 
                        key={idx} 
                        onClick={() => insertSnippetText(s.code)}
                        className="p-3 rounded-xl cursor-pointer bg-[var(--glass)] hover:bg-[var(--glass-hover)] border border-[var(--border)] hover:border-[var(--accent)]/50 transition-colors flex flex-col gap-1 font-sans"
                      >
                        <span className="text-xs font-semibold text-foreground font-heading">{s.name}</span>
                        <span className="text-[10px] text-foreground-muted">{s.desc}</span>
                        <pre className="text-[9px] font-mono bg-[var(--bg-2)]/60 p-2 rounded border border-[var(--glass-border)] text-foreground-muted mt-1 max-h-20 overflow-x-auto whitespace-pre">
                          {s.code}
                        </pre>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-12 text-xs text-foreground-muted">
                      No snippets available for {langLabel(activeFile.language)}.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* AI Complexity Explainer Sidebar */}
            {activeFile && showComplexity && (
              <div className="glass-l2 w-96 h-full flex flex-col absolute right-0 top-0 bottom-0 z-40 border-l border-y-0 border-r-0 rounded-none shadow-2xl animate-slide-in-right overflow-hidden">
                <div className="flex items-center justify-between p-4 border-b border-white/5 shrink-0 select-none">
                  <div className="flex items-center gap-2">
                    <Clock size={16} className="text-[var(--accent)]" />
                    <span className="text-xs font-bold text-foreground font-heading">Complexity Explainer</span>
                  </div>
                  <Button variant="icon" onClick={() => setShowComplexity(false)} className="text-foreground-muted hover:text-foreground p-1">
                    <X size={14} />
                  </Button>
                </div>
                <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4 scrollbar-thin">
                  {explainingComplexity ? (
                    <div className="flex flex-col items-center justify-center py-24 gap-3 select-none">
                      <Loader2 size={24} className="animate-spin text-[var(--accent)]" />
                      <span className="text-xs text-foreground-muted">Analyzing complexity with AI...</span>
                    </div>
                  ) : complexityText ? (
                    <div className="prose prose-invert max-w-none text-xs text-foreground-secondary leading-relaxed font-sans">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{complexityText}</ReactMarkdown>
                      <Button 
                        onClick={explainComplexity}
                        variant="glass"
                        className="mt-6 w-full py-2 flex items-center justify-center gap-1.5 text-xs font-semibold hover:text-white"
                      >
                        <Sparkles size={12} className="text-violet-400" />
                        Re-Analyze Code
                      </Button>
                    </div>
                  ) : (
                    <div className="text-center py-12 text-xs text-foreground-muted select-none">
                      No complexity analysis available. Click "Complexity" to generate.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Output panel */}
          {showOutput && (
            <OutputPanel 
              output={output} 
              running={running} 
              onClose={() => setShowOutput(false)} 
              stdin={stdin} 
              setStdin={setStdin} 
            />
          )}

          {/* Status bar */}
          {activeFile && (
            <div 
              className="flex items-center gap-4 px-4 h-6 shrink-0 text-[10px] select-none text-white/90 font-mono"
              style={{ backgroundColor: langColor(activeFile.language) }}
            >
              <span className="font-bold uppercase tracking-wider">{langLabel(activeFile.language)}</span>
              <span className="opacity-80">Ln {cursorPos.line}, Col {cursorPos.col}</span>
              <span className="opacity-85">UTF-8</span>
              <span className="opacity-85">Spaces: 4</span>
              {wordWrap && <span className="opacity-85">Wrap</span>}
              <span className="ml-auto opacity-75">
                {FONT_OPTIONS.find(f => f.id === fontFamily)?.label.replace(' 😄','') || ''} · {fontSize}px · ⌘S to save
              </span>
            </div>
          )}
        </div>

        {showNewModal && <NewFileModal onClose={() => setShowNewModal(false)} onCreate={createFile} />}
        {renameFile   && <RenameModal  file={renameFile} onClose={() => setRenameFile(null)} onRename={renameFileFn} />}

        {/* AI Prompt input dialog */}
        {aiPromptOpen && (
          <div className="fixed inset-0 z-[1200] flex items-end justify-center pb-10 lg:items-center p-4 bg-black/60 backdrop-blur-md" onClick={() => setAiPromptOpen(false)}>
            <div className="glass-l2 w-full max-w-lg p-6 relative flex flex-col gap-4 animate-fade-in" onClick={e => e.stopPropagation()}>
              <Button variant="icon" onClick={() => setAiPromptOpen(false)} className="absolute top-4 right-4 text-foreground-muted hover:text-foreground p-1">
                <X size={16} />
              </Button>
              <div className="flex items-center gap-3">
                <div className="w-8.5 h-8.5 rounded-xl flex items-center justify-center bg-gradient-to-tr from-[var(--accent)] to-indigo-500 shadow-[0_2px_12px_rgba(124,108,255,0.3)]">
                  <Wand2 size={15} className="text-white" />
                </div>
                <div>
                  <p className="font-heading font-bold text-sm text-foreground">Ask AI to edit your code</p>
                  <p className="text-[10px] text-foreground-muted mt-0.5">
                    {activeFile?.name} &middot; {langLabel(activeFile?.language)}
                  </p>
                </div>
              </div>
              <form onSubmit={submitAiPrompt} className="flex flex-col gap-4">
                <textarea
                  autoFocus
                  value={aiPromptText}
                  onChange={e => setAiPromptText(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitAiPrompt(e) } }}
                  placeholder="e.g. write the main function and make this program run"
                  rows={3}
                  className="w-full bg-[var(--glass)] border border-[var(--border)] focus:border-[var(--accent)] rounded-xl px-3 py-2.5 text-xs text-foreground outline-none resize-none font-sans leading-relaxed"
                />

                {/* Quick Refactoring Presets */}
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Optimize Complexity 🚀', text: 'Optimize the time and space complexity of this code.' },
                    { label: 'Add Comments 📝', text: 'Add clear comments and documentation to this code.' },
                    { label: 'Fix Bugs 🐛', text: 'Find and fix any potential bugs or edge cases in this code.' },
                    { label: 'Modernize Syntax 🛠️', text: 'Modernize the syntax and structure of this code.' },
                    { label: 'Write Tests 🧪', text: 'Write comprehensive unit tests for this code.' },
                  ].map(p => (
                    <button 
                      key={p.label}
                      type="button"
                      onClick={() => setAiPromptText(p.text)}
                      className="text-[9.5px] px-2.5 py-1 rounded-lg border border-[var(--border)] bg-white/5 hover:bg-white/10 text-foreground-secondary hover:text-foreground transition-colors cursor-pointer select-none font-sans font-medium"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 select-none">
                  <span className="text-[9.5px] text-foreground-muted font-sans">Enter to send &middot; Shift+Enter for newline</span>
                  <div className="flex gap-2 justify-end">
                    <Button type="button" onClick={() => setAiPromptOpen(false)} variant="glass" className="py-1.5 px-3.5 text-xs font-semibold">
                      Cancel
                    </Button>
                    <Button type="submit" disabled={!aiPromptText.trim()} className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-background">
                      <Wand2 size={11} /> <span>Send</span>
                    </Button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        {aiPlan && (
          <div className="fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md" onClick={() => setAiPlan(null)}>
            <div className="glass-l2 w-full max-w-4xl p-6 relative flex flex-col gap-4 max-h-[90vh] animate-fade-in" onClick={e => e.stopPropagation()}>
              <Button variant="icon" onClick={() => setAiPlan(null)} className="absolute top-4 right-4 text-foreground-muted hover:text-foreground p-1">
                <X size={16} />
              </Button>
              <div className="flex items-center gap-3 select-none">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-gradient-to-tr from-[var(--accent)] to-indigo-500 shadow-[0_2px_12px_rgba(124,108,255,0.3)]">
                  <Wand2 size={17} className="text-white" />
                </div>
                <div>
                  <p className="font-heading font-bold text-base text-foreground">AI Proposed Changes</p>
                  <p className="text-xs text-foreground-muted mt-0.5">Review diff of the changes before applying</p>
                </div>
              </div>
              
              <div className="rounded-xl px-4 py-3 bg-[var(--glass)] border border-[var(--border)] font-sans">
                <p className="text-xs text-foreground leading-relaxed"><strong>Plan:</strong> {aiPlan.plan}</p>
              </div>

              {/* Code Diff Box */}
              <div className="flex-1 overflow-y-auto font-mono text-[11px] rounded-xl p-3 border border-[var(--border)] bg-[#090d13] leading-relaxed max-h-[50vh] select-text">
                {(() => {
                  const diff = computeLineDiff(activeContent, aiPlan.code)
                  return diff.map((line, idx) => {
                    let bgColor = 'transparent'
                    let textColor = 'var(--text-secondary)'
                    let prefix = '  '
                    
                    if (line.type === 'added') {
                      bgColor = 'rgba(46, 160, 67, 0.15)'
                      textColor = '#3fb950'
                      prefix = '+ '
                    } else if (line.type === 'removed') {
                      bgColor = 'rgba(248, 81, 73, 0.15)'
                      textColor = '#f85149'
                      prefix = '- '
                    }
                    
                    return (
                      <div key={idx} className="flex px-1 py-0.5 rounded whitespace-pre-wrap" style={{ backgroundColor: bgColor, color: textColor }}>
                        <span className="opacity-50 select-none mr-2.5 w-4 inline-block">{prefix}</span>
                        <span>{line.text}</span>
                      </div>
                    )
                  })
                })()}
              </div>

              <div className="flex gap-2 justify-end select-none">
                <Button onClick={() => setAiPlan(null)} variant="glass" className="py-2 px-4 text-xs font-semibold">
                  Cancel
                </Button>
                <Button onClick={applyAiCompletion} className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-background">
                  <Wand2 size={13} /> <span>Apply Changes</span>
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  )
}
