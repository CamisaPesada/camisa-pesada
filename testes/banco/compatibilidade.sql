-- Confere se uma chamada RPC do site antigo (main) ainda acha a funcao: mesmo nome e todos os
-- parametros sem valor padrao vindo na chamada (PostgREST casa a funcao pelos NOMES).
create or replace function pg_temp.teste_rpc_compativel(p_nome text, p_params text[])
returns void
language plpgsql
as $$
declare
  v_ok boolean := false;
  f record;
begin
  for f in
    select p.proargnames, p.pronargs, p.pronargdefaults, p.proargmodes
    from pg_proc p
    where p.proname = p_nome and p.pronamespace = 'public'::regnamespace
  loop
    -- nomes dos argumentos de entrada, na ordem
    if (select coalesce(bool_and(nomes.n = any(p_params)), true)
        from unnest(f.proargnames[1:f.pronargs - f.pronargdefaults]) as nomes(n))
       and (select coalesce(bool_and(par = any(f.proargnames[1:f.pronargs])), true) from unnest(p_params) as par) then
      v_ok := true;
    end if;
  end loop;
  if not v_ok then
    raise exception 'O site da main chama %(%) e essa funcao sumiu ou mudou de parametros (Regra R3.17)', p_nome, array_to_string(p_params, ', ');
  end if;
end;
$$;
