-- Adapted from two4teezee's OPFA tutorials.lua; state, hit and cancel checks preserved.
local gethitvar, playerid, stateno, combocount = getHitVar, playerId, stateNo, comboCount
local hitpausetime, movehit, movecountered = hitPauseTime, moveHit, moveCountered
return function(start, ct, cts, ctms)
	local nctms
local helpercheck = false
		local projcheck = false
		local maincharcheck = false
		player(2)
		local attackerid = gethitvar('playerid')
		player(1)
		local attackerstate = nil
		local attackeranim = nil
		if attackerid > 0 then
			playerid(attackerid)
			attackerstate = stateno()
			attackeranim = anim()
			player(1)
			-- Can uncomment this section to debug helper/proj data
			-- print("ID: " .. attackerid)
			-- print("State: " .. attackerstate)
			-- print("Anim: " .. attackeranim)
		end

		if (start.tutorials.tutorial[ct].tutorialstep[cts].ishelper[ctms] and start.tutorials.tutorial[ct].tutorialstep[cts].stateno[ctms] == attackerstate) and (attackeranim == start.tutorials.tutorial[ct].tutorialstep[cts].animno[ctms] or start.tutorials.tutorial[ct].tutorialstep[cts].animno[ctms] == nil) then
			helpercheck = true
			if start.tutorials.tutorial[ct].tutorialstep[cts].validforvar ~= nil and helpercheck then
				for i = 1, #start.tutorials.tutorial[ct].tutorialstep[cts].validforvar, 1 do
					if helpercheck then
						helpercheck = var(start.tutorials.tutorial[ct].tutorialstep[cts].validforvar[i]) == start.tutorials.tutorial[ct].tutorialstep[cts].validforval[i]
					end
				end
			end
		end

		if (start.tutorials.tutorial[ct].tutorialstep[cts].isproj[ctms] and start.tutorials.tutorial[ct].tutorialstep[cts].stateno[ctms] == attackerstate) and (attackeranim == start.tutorials.tutorial[ct].tutorialstep[cts].animno[ctms] or start.tutorials.tutorial[ct].tutorialstep[cts].animno[ctms] == nil) then
			projcheck = true
			if start.tutorials.tutorial[ct].tutorialstep[cts].validforvar ~= nil and projcheck then
				for i = 1, #start.tutorials.tutorial[ct].tutorialstep[cts].validforvar, 1 do
					if projcheck then
						projcheck = var(start.tutorials.tutorial[ct].tutorialstep[cts].validforvar[i]) == start.tutorials.tutorial[ct].tutorialstep[cts].validforval[i]
					end
				end
			end
		end

		maincharcheck = (stateno() == start.tutorials.tutorial[ct].tutorialstep[cts].stateno[ctms] and not(start.tutorials.tutorial[ct].tutorialstep[cts].isproj[ctms]) and not(start.tutorials.tutorial[ct].tutorialstep[cts].ishelper[ctms]) and (anim() == start.tutorials.tutorial[ct].tutorialstep[cts].animno[ctms] or start.tutorials.tutorial[ct].tutorialstep[cts].animno[ctms] == nil) and ((hitpausetime() > 1 and movehit() and combocount() > start.tutorials.combocounter) or start.tutorials.tutorial[ct].tutorialstep[cts].isthrow[ctms] or start.tutorials.tutorial[ct].tutorialstep[cts].hitcount[ctms] == 0))
		if start.tutorials.tutorial[ct].tutorialstep[cts].validforvar ~= nil and maincharcheck then
			for i = 1, #start.tutorials.tutorial[ct].tutorialstep[cts].validforvar, 1 do
				if maincharcheck then
					maincharcheck = var(start.tutorials.tutorial[ct].tutorialstep[cts].validforvar[i]) == start.tutorials.tutorial[ct].tutorialstep[cts].validforval[i]
				end
			end
		end		

		if start.tutorials.validfortickcount > 0 then
			start.tutorials.validfortickcount = start.tutorials.validfortickcount - 1
		end
		
		if maincharcheck or projcheck or helpercheck then
			if start.tutorials.tutorial[ct].tutorialstep[cts].hitcount[ctms] >= 1 then
				if start.tutorials.tutorial[ct].tutorialstep[cts].stephitscount[ctms] == 0 then
					start.tutorials.tutorial[ct].tutorialstep[cts].combocountonstep[ctms] = combocount()
				end
				if combocount() - start.tutorials.tutorial[ct].tutorialstep[cts].stephitscount[ctms] == start.tutorials.tutorial[ct].tutorialstep[cts].combocountonstep[ctms] then
					start.tutorials.tutorial[ct].tutorialstep[cts].stephitscount[ctms] = start.tutorials.tutorial[ct].tutorialstep[cts].stephitscount[ctms] + 1
				end
			elseif start.tutorials.tutorial[ct].tutorialstep[cts].hitcount[ctms] == 0 then
				start.tutorials.tutorial[ct].tutorialstep[cts].stephitscount[ctms] = 0
			end

			if start.tutorials.tutorial[ct].tutorialstep[cts].hitcount[ctms] == start.tutorials.tutorial[ct].tutorialstep[cts].stephitscount[ctms] then
				nctms = ctms + 1
				-- First, check that the microstep has passed
				if nctms >= 1 and ((combocount() > 0 and (start.tutorials.tutorial[ct].tutorialstep[cts].iscounterhit[ctms] and movecountered() > 0) or not start.tutorials.tutorial[ct].tutorialstep[cts].iscounterhit[ctms]) or start.tutorials.tutorial[ct].tutorialstep[cts].hitcount[ctms] == 0) then
					if nctms >= 1 and ((start.tutorials.tutorial[ct].tutorialstep[cts].hitcount[ctms] > 1 and combocount() == start.tutorials.tutorial[ct].tutorialstep[cts].stephitscount[ctms] + start.tutorials.tutorial[ct].tutorialstep[cts].combocountonstep[ctms] - 1) or start.tutorials.tutorial[ct].tutorialstep[cts].hitcount[ctms] == 1 or start.tutorials.tutorial[ct].tutorialstep[cts].hitcount[ctms] == 0) then
						start.tutorials.currenttutorialmicrostep = nctms
						if start.tutorials.tutorial[ct].tutorialstep[cts].validfortickcount[ctms] ~= nil then
							start.tutorials.validfortickcount = start.tutorials.tutorial[ct].tutorialstep[cts].validfortickcount[ctms]
						else
							start.tutorials.validfortickcount = 0
						end
						start.tutorials.combocounter = combocount()
					elseif ((combocount() == 0 and start.tutorials.tutorial[ct].tutorialstep[cts].hitcount[ctms] ~= 0) and start.tutorials.validfortickcount == 0) or (start.tutorials.validfortickcount > 0 and combocount() > start.tutorials.combocounter) then
						start.tutorials.currenttutorialstep = 1
						start.tutorials.currenttutorialmicrostep = 1
						start.tutorials.tutorial[ct].tutorialstep[cts].stephitscount[ctms] = 0
						start.tutorials.tutorial[ct].tutorialstep[cts].combocountonstep[ctms] = 0
						start.tutorials.combocounter = 0
						start.tutorials.validfortickcount = 0
					end
				end
				-- Next, if microstep is exceeded, go to next tutorial step
				if start.tutorials.currenttutorialmicrostep > start.tutorials.tutorial[ct].tutorialstep[cts].numofmicrosteps then
					start.tutorials.currenttutorialmicrostep = 1
					start.tutorials.currenttutorialstep = cts + 1
					if start.tutorials.tutorial[ct].tutorialstep[cts].hitcount[ctms] ~= 0 and combocount() == 0 and combocount() == start.tutorials.combocounter then
						start.tutorials.combocounter = start.tutorials.combocounter + 1
					else
						start.tutorials.combocounter = combocount()
					end	
					if start.tutorials.tutorial[ct].tutorialstep[cts].validfortickcount[ctms] ~= nil then
						start.tutorials.validfortickcount = start.tutorials.tutorial[ct].tutorialstep[cts].validfortickcount[ctms]
					else
						start.tutorials.validfortickcount = 0
					end
					if start.tutorials.currenttutorialstep > #start.tutorials.tutorial[ct].tutorialstep then
						-- If tutorial step was last, go to next tutorial and display success banner
						start.tutorials.completed = true
					end
				end
			end
		elseif ((combocount() == 0 and start.tutorials.tutorial[ct].tutorialstep[cts].hitcount[ctms] ~= 0) and start.tutorials.validfortickcount == 0) or (start.tutorials.validfortickcount > 0 and combocount() > start.tutorials.combocounter) then
			start.tutorials.currenttutorialstep = 1
			start.tutorials.currenttutorialmicrostep = 1
			start.tutorials.combocounter = 0
			start.tutorials.tutorial[ct].tutorialstep[cts].stephitscount[ctms] = 0
			start.tutorials.tutorial[ct].tutorialstep[cts].combocountonstep[ctms] = 0
			start.tutorials.validfortickcount = 0
		end
end
