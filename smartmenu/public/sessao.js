const Sessao={DURACAO:18e5,
 ler(c){const m=document.cookie.match('(?:^|; )st_'+c+'=(\\d+)');return m?+m[1]:null},
 criar(c){document.cookie=`st_${c}=${Date.now()}; Max-Age=31536000; Path=./; SameSite=Lax${location.protocol==='https:'?'; Secure':''}`;return this.ler(c)},
 abrir(c){return this.ler(c)??this.criar(c)},
 valida(c,i){const d=Date.now()-i;return this.ler(c)===i&&d>=0&&d<this.DURACAO}
};
